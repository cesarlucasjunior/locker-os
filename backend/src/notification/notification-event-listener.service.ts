import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  DELIVERY_STORED_EVENT,
  PICKUP_LINK_REGENERATED_EVENT,
} from '../delivery/delivery-events';
import type {
  DeliveryStoredEvent,
  PickupLinkRegeneratedEvent,
} from '../delivery/delivery-events';
import {
  DELIVERY_PICKED_UP_EVENT,
  PICKUP_FAILED_EVENT,
} from '../pickup/pickup-events';
import type {
  DeliveryPickedUpEvent,
  PickupFailedEvent,
} from '../pickup/pickup-events';
import { NotificationService } from './notification.service';
import { buildPickupUrl } from './pickup-url.util';

/**
 * Nunca importado pelos módulos delivery/pickup — a relação é inversa (eles
 * emitem, notification escuta), então nenhum dos dois precisa saber que
 * notification existe.
 */
@Injectable()
export class NotificationEventListenerService {
  private readonly logger = new Logger(NotificationEventListenerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly config: ConfigService,
  ) {}

  // Ver o comentário equivalente em PickupHardwareListenerService: emit()
  // não espera listeners assíncronos, então cada handler fica atrás de um
  // try/catch pra nunca virar um unhandled rejection.
  @OnEvent(DELIVERY_STORED_EVENT)
  async handleDeliveryStored(event: DeliveryStoredEvent): Promise<void> {
    try {
      await this.onDeliveryStored(event);
    } catch (error) {
      this.logger.error(`Falha reagindo a ${DELIVERY_STORED_EVENT}`, error);
    }
  }

  @OnEvent(PICKUP_LINK_REGENERATED_EVENT)
  async handlePickupLinkRegenerated(
    event: PickupLinkRegeneratedEvent,
  ): Promise<void> {
    try {
      await this.onPickupLinkRegenerated(event);
    } catch (error) {
      this.logger.error(
        `Falha reagindo a ${PICKUP_LINK_REGENERATED_EVENT}`,
        error,
      );
    }
  }

  @OnEvent(DELIVERY_PICKED_UP_EVENT)
  async handleDeliveryPickedUp(event: DeliveryPickedUpEvent): Promise<void> {
    try {
      await this.onDeliveryPickedUp(event);
    } catch (error) {
      this.logger.error(`Falha reagindo a ${DELIVERY_PICKED_UP_EVENT}`, error);
    }
  }

  @OnEvent(PICKUP_FAILED_EVENT)
  async handlePickupFailed(event: PickupFailedEvent): Promise<void> {
    try {
      await this.onPickupFailed(event);
    } catch (error) {
      this.logger.error(`Falha reagindo a ${PICKUP_FAILED_EVENT}`, error);
    }
  }

  private async onDeliveryStored(event: DeliveryStoredEvent): Promise<void> {
    const delivery = await this.prisma.delivery.findUniqueOrThrow({
      where: { id: event.deliveryId },
      include: { resident: true, condominium: true, compartment: true },
    });

    await this.notificationService.notifyDeliveryAvailable({
      deliveryId: delivery.id,
      tenantId: delivery.tenantId,
      residentId: delivery.residentId,
      residentPhone: delivery.resident.phone,
      residentName: delivery.resident.name,
      condominiumName: delivery.condominium.name,
      compartmentCode: delivery.compartment?.code ?? '',
      pickupUrl: buildPickupUrl(this.config, event.pickupToken),
    });
  }

  private async onPickupLinkRegenerated(
    event: PickupLinkRegeneratedEvent,
  ): Promise<void> {
    const delivery = await this.prisma.delivery.findUniqueOrThrow({
      where: { id: event.deliveryId },
      include: { resident: true },
    });

    await this.notificationService.notifyPickupReminder({
      deliveryId: delivery.id,
      tenantId: delivery.tenantId,
      residentId: delivery.residentId,
      residentPhone: delivery.resident.phone,
      residentName: delivery.resident.name,
      pickupUrl: buildPickupUrl(this.config, event.pickupToken),
    });
  }

  private async onDeliveryPickedUp(
    event: DeliveryPickedUpEvent,
  ): Promise<void> {
    const delivery = await this.prisma.delivery.findUniqueOrThrow({
      where: { id: event.deliveryId },
      include: { resident: true },
    });

    await this.notificationService.notifyPickupConfirmation({
      deliveryId: delivery.id,
      tenantId: delivery.tenantId,
      residentId: delivery.residentId,
      residentPhone: delivery.resident.phone,
      residentName: delivery.resident.name,
    });
  }

  private async onPickupFailed(event: PickupFailedEvent): Promise<void> {
    const delivery = await this.prisma.delivery.findUniqueOrThrow({
      where: { id: event.deliveryId },
      include: { resident: true },
    });

    await this.notificationService.notifyPickupError({
      deliveryId: delivery.id,
      tenantId: delivery.tenantId,
      residentId: delivery.residentId,
      residentPhone: delivery.resident.phone,
      residentName: delivery.resident.name,
    });
  }
}
