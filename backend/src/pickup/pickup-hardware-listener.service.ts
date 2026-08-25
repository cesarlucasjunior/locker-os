import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PickupAuthorizationStatus } from '@prisma/client';
import type { HardwareEvent } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PickupTokenService } from './pickup-token.service';
import { DELIVERY_PICKED_UP_EVENT } from './pickup-events';
import type { DeliveryPickedUpEvent } from './pickup-events';

/**
 * Reage a eventos de hardware pra avançar a máquina de estados do pickup.
 * Nunca importado pelo módulo hardware — a relação é inversa (hardware
 * emite, pickup escuta), então hardware nunca precisa saber que pickup
 * existe.
 */
@Injectable()
export class PickupHardwareListenerService {
  private readonly logger = new Logger(PickupHardwareListenerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly pickupTokenService: PickupTokenService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // EventEmitter2.emit() não espera listeners assíncronos — uma rejeição
  // não tratada aqui viraria um unhandled rejection capaz de derrubar o
  // processo (comportamento padrão do Node desde a v15). Todo handler fica
  // atrás de um try/catch que só loga.
  @OnEvent('hardware.door_opened')
  async handleDoorOpened(event: HardwareEvent): Promise<void> {
    try {
      await this.onDoorOpened(event);
    } catch (error) {
      this.logger.error('Falha reagindo a hardware.door_opened', error);
    }
  }

  @OnEvent('hardware.door_closed')
  async handleDoorClosed(event: HardwareEvent): Promise<void> {
    try {
      await this.onDoorClosed(event);
    } catch (error) {
      this.logger.error('Falha reagindo a hardware.door_closed', error);
    }
  }

  private async onDoorOpened(event: HardwareEvent): Promise<void> {
    if (!event.compartmentId) return;

    const authorization = await this.findActive(
      event.compartmentId,
      'OPEN_COMMAND_SENT',
    );
    if (!authorization) return;

    await this.prisma.pickupAuthorization.update({
      where: { id: authorization.id },
      data: { status: 'DOOR_OPENED', doorOpenedAt: new Date() },
    });

    await this.auditService.recordUnauthenticated(
      'DOOR_OPENED',
      'Delivery',
      authorization.deliveryId,
      authorization.delivery.tenantId,
    );
  }

  private async onDoorClosed(event: HardwareEvent): Promise<void> {
    if (!event.compartmentId) return;

    const authorization = await this.findActive(
      event.compartmentId,
      'DOOR_OPENED',
    );
    if (!authorization) return;

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.pickupAuthorization.update({
        where: { id: authorization.id },
        data: { status: 'COMPLETED', doorClosedAt: now, completedAt: now },
      }),
      this.prisma.delivery.update({
        where: { id: authorization.deliveryId },
        data: { status: 'PICKED_UP', pickedUpAt: now },
      }),
      this.prisma.compartment.update({
        where: { id: event.compartmentId },
        data: { status: 'AVAILABLE' },
      }),
    ]);

    await this.pickupTokenService.revokeForDelivery(authorization.deliveryId);

    await this.auditService.recordUnauthenticated(
      'DELIVERY_PICKED_UP',
      'Delivery',
      authorization.deliveryId,
      authorization.delivery.tenantId,
    );

    this.eventEmitter.emit(DELIVERY_PICKED_UP_EVENT, {
      deliveryId: authorization.deliveryId,
      tenantId: authorization.delivery.tenantId,
    } satisfies DeliveryPickedUpEvent);

    this.logger.log(
      `Entrega ${authorization.deliveryId} retirada com sucesso.`,
    );
  }

  private findActive(compartmentId: string, status: PickupAuthorizationStatus) {
    return this.prisma.pickupAuthorization.findFirst({
      where: { status, delivery: { compartmentId } },
      include: { delivery: true },
      orderBy: { authorizedAt: 'desc' },
    });
  }
}
