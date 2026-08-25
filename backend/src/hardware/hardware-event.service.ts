import { Injectable } from '@nestjs/common';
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
  constructor(private readonly prisma: PrismaService) {}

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

    return this.prisma.hardwareEvent.update({
      where: { id: event.id },
      data: { processedAt: new Date() },
    });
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
        break;
    }
  }
}
