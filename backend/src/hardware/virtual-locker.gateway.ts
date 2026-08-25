import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUniqueConstraintError } from '../common/prisma/prisma-errors.util';
import { HardwareEventService } from './hardware-event.service';
import {
  HardwareGateway,
  HardwareStatus,
  OpenCompartmentParams,
  OpenCompartmentResult,
} from './hardware-gateway.interface';

// Mais lento que o mínimo técnico de propósito: dá tempo de ver a porta
// abrindo/fechando num demo/piloto visual, em vez de piscar rápido demais
// pra alguém acompanhar.
const DOOR_OPEN_DELAY_MS = 1200;
const DOOR_CLOSE_DELAY_MS = 1200;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulador de locker: nenhum hardware físico envolvido. Reproduz o
 * comportamento assíncrono real (delay, abertura, fechamento) pra permitir
 * validar o produto inteiro sem depender de um fabricante.
 */
@Injectable()
export class VirtualLockerGateway implements HardwareGateway {
  private readonly logger = new Logger(VirtualLockerGateway.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly hardwareEventService: HardwareEventService,
  ) {}

  async openCompartment(
    params: OpenCompartmentParams,
  ): Promise<OpenCompartmentResult> {
    const locker = await this.prisma.locker.findUniqueOrThrow({
      where: { id: params.lockerId },
    });

    if (locker.status !== 'ONLINE') {
      const result: OpenCompartmentResult = {
        accepted: false,
        status: 'FAILED',
        reason: 'LOCKER_OFFLINE',
      };
      await this.recordCommand(params, result);
      return result;
    }

    const created = await this.recordCommand(params, {
      accepted: true,
      status: 'SENT',
    });
    if (!created) {
      // commandId já processado antes (idempotência): não reagenda o ciclo de porta de novo.
      return this.resultFromExistingCommand(params.commandId);
    }

    this.simulateDoorCycle(params.lockerId, params.compartmentId).catch(
      (error: unknown) => {
        this.logger.error(
          'Erro simulando ciclo de porta do Virtual Locker',
          error,
        );
      },
    );

    return { accepted: true, status: 'SENT' };
  }

  async getLockerStatus(lockerId: string): Promise<HardwareStatus> {
    const locker = await this.prisma.locker.findUniqueOrThrow({
      where: { id: lockerId },
    });
    return {
      online: locker.status === 'ONLINE',
      lastSeenAt: locker.lastSeenAt,
    };
  }

  /** Persiste o HardwareCommand. Retorna false se commandId já existia (idempotência). */
  private async recordCommand(
    params: OpenCompartmentParams,
    result: OpenCompartmentResult,
  ): Promise<boolean> {
    try {
      await this.prisma.hardwareCommand.create({
        data: {
          commandId: params.commandId,
          tenantId: params.tenantId,
          lockerId: params.lockerId,
          compartmentId: params.compartmentId,
          status: result.status,
          reason: result.reason,
        },
      });
      return true;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return false;
      }
      throw error;
    }
  }

  private async resultFromExistingCommand(
    commandId: string,
  ): Promise<OpenCompartmentResult> {
    const existing = await this.prisma.hardwareCommand.findUniqueOrThrow({
      where: { commandId },
    });
    return {
      accepted: existing.status === 'SENT',
      status: existing.status,
      reason: existing.reason ?? undefined,
    };
  }

  private async simulateDoorCycle(
    lockerId: string,
    compartmentId: string,
  ): Promise<void> {
    await delay(DOOR_OPEN_DELAY_MS);
    await this.hardwareEventService.ingest({
      eventId: randomUUID(),
      lockerId,
      compartmentId,
      type: 'DOOR_OPENED',
    });

    await delay(DOOR_CLOSE_DELAY_MS);
    await this.hardwareEventService.ingest({
      eventId: randomUUID(),
      lockerId,
      compartmentId,
      type: 'DOOR_CLOSED',
    });
  }
}
