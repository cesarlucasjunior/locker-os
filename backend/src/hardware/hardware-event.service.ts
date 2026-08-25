import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { HardwareEvent, HardwareEventType, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintError } from '../common/prisma/prisma-errors.util';

export interface IngestHardwareEventInput {
  eventId: string;
  lockerId: string;
  compartmentId?: string;
  type: HardwareEventType;
  payload?: Record<string, unknown>;
}

@Injectable()
export class HardwareEventService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Ingestão idempotente: reapresentar o mesmo eventId nunca reprocessa o
   * evento nem reaplica seus efeitos colaterais — devolve o registro já
   * existente.
   */
  async ingest(input: IngestHardwareEventInput) {
    const locker = await this.prisma.locker.findUniqueOrThrow({
      where: { id: input.lockerId },
    });

    let event: HardwareEvent;
    try {
      event = await this.prisma.hardwareEvent.create({
        data: {
          eventId: input.eventId,
          tenantId: locker.tenantId,
          lockerId: input.lockerId,
          compartmentId: input.compartmentId,
          type: input.type,
          payload: input.payload as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return this.prisma.hardwareEvent.findUniqueOrThrow({
          where: { eventId: input.eventId },
        });
      }
      throw error;
    }

    await this.applySideEffects(input);

    const processed = await this.prisma.hardwareEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date() },
    });

    // Emitido só na primeira vez que o evento é processado (nunca no
    // atalho de idempotência acima) — quem reage (ex: pickup) nunca vê
    // o mesmo evento duas vezes.
    this.eventEmitter.emit(`hardware.${input.type.toLowerCase()}`, processed);

    return processed;
  }

  private async applySideEffects(
    input: IngestHardwareEventInput,
  ): Promise<void> {
    switch (input.type) {
      case 'ONLINE':
        await this.prisma.locker.update({
          where: { id: input.lockerId },
          data: { status: 'ONLINE', lastSeenAt: new Date() },
        });
        break;
      case 'OFFLINE':
        await this.prisma.locker.update({
          where: { id: input.lockerId },
          data: { status: 'OFFLINE', lastSeenAt: new Date() },
        });
        break;
      case 'DOOR_OPENED':
        await this.prisma.locker.update({
          where: { id: input.lockerId },
          data: { lastSeenAt: new Date() },
        });
        if (input.compartmentId) {
          await this.prisma.compartment.update({
            where: { id: input.compartmentId },
            data: { status: 'OPEN' },
          });
        }
        break;
      case 'DOOR_CLOSED':
        await this.prisma.locker.update({
          where: { id: input.lockerId },
          data: { lastSeenAt: new Date() },
        });
        if (input.compartmentId) {
          await this.releaseIfNoActiveDelivery(input.compartmentId);
        }
        break;
    }
  }

  /**
   * Fechar a porta de um compartimento OPEN sem nenhuma entrega ativa
   * associada (ex: abertura manual de um compartimento vazio para
   * manutenção) o devolve pra AVAILABLE. Se houver uma entrega ativa
   * (ALLOCATED/STORED/PICKUP_PENDING), não mexe — o pickup flow é quem
   * decide essa transição, pra não liberar um compartimento que ainda tem
   * pacote dentro.
   */
  private async releaseIfNoActiveDelivery(
    compartmentId: string,
  ): Promise<void> {
    const compartment = await this.prisma.compartment.findUnique({
      where: { id: compartmentId },
    });
    if (compartment?.status !== 'OPEN') return;

    const activeDelivery = await this.prisma.delivery.findFirst({
      where: {
        compartmentId,
        status: { in: ['ALLOCATED', 'STORED', 'PICKUP_PENDING'] },
      },
    });
    if (activeDelivery) return;

    await this.prisma.compartment.update({
      where: { id: compartmentId },
      data: { status: 'AVAILABLE' },
    });
  }
}
