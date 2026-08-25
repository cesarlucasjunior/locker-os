import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { WHATSAPP_GATEWAY } from './whatsapp-gateway.interface';
import type {
  NotificationResult,
  WhatsAppGateway,
} from './whatsapp-gateway.interface';

interface RecipientContext {
  deliveryId: string | null;
  tenantId: string;
  residentId: string;
  residentPhone: string;
  residentName: string;
}

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    @Inject(WHATSAPP_GATEWAY) private readonly gateway: WhatsAppGateway,
  ) {}

  async notifyDeliveryAvailable(
    ctx: RecipientContext & {
      condominiumName: string;
      compartmentCode: string;
      pickupUrl: string;
    },
  ): Promise<void> {
    const notificationId = randomUUID();
    const result = await this.gateway.sendDeliveryAvailableNotification({
      notificationId,
      residentPhone: ctx.residentPhone,
      residentName: ctx.residentName,
      condominiumName: ctx.condominiumName,
      compartmentCode: ctx.compartmentCode,
      pickupUrl: ctx.pickupUrl,
    });
    await this.persist(notificationId, ctx, 'DELIVERY_AVAILABLE', result);
  }

  async notifyPickupReminder(
    ctx: RecipientContext & { pickupUrl: string },
  ): Promise<void> {
    const notificationId = randomUUID();
    const result = await this.gateway.sendPickupReminder({
      notificationId,
      residentPhone: ctx.residentPhone,
      residentName: ctx.residentName,
      pickupUrl: ctx.pickupUrl,
    });
    await this.persist(notificationId, ctx, 'PICKUP_REMINDER', result);
  }

  async notifyPickupConfirmation(ctx: RecipientContext): Promise<void> {
    const notificationId = randomUUID();
    const result = await this.gateway.sendPickupConfirmation({
      notificationId,
      residentPhone: ctx.residentPhone,
      residentName: ctx.residentName,
    });
    await this.persist(notificationId, ctx, 'PICKUP_CONFIRMATION', result);
  }

  async notifyPickupError(ctx: RecipientContext): Promise<void> {
    const notificationId = randomUUID();
    const result = await this.gateway.sendPickupError({
      notificationId,
      residentPhone: ctx.residentPhone,
      residentName: ctx.residentName,
    });
    await this.persist(notificationId, ctx, 'ERROR', result);
  }

  private async persist(
    notificationId: string,
    ctx: RecipientContext,
    type: NotificationType,
    result: NotificationResult,
  ): Promise<void> {
    await this.prisma.notification.create({
      data: {
        notificationId,
        tenantId: ctx.tenantId,
        deliveryId: ctx.deliveryId,
        residentId: ctx.residentId,
        type,
        status: result.accepted ? 'SENT' : 'FAILED',
        providerMessageId: result.providerMessageId,
        failureReason: result.reason,
        sentAt: result.accepted ? new Date() : null,
      },
    });

    if (ctx.deliveryId) {
      await this.auditService.recordSystem(
        'NOTIFICATION_SENT',
        'Delivery',
        ctx.deliveryId,
        ctx.tenantId,
        {
          notificationId,
          type,
        },
      );
    }
  }
}
