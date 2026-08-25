export interface NotificationResult {
  accepted: boolean;
  providerMessageId?: string;
  reason?: string;
}

export interface DeliveryAvailableInput {
  notificationId: string;
  residentPhone: string;
  residentName: string;
  condominiumName: string;
  compartmentCode: string;
  pickupUrl: string;
}

export interface PickupReminderInput {
  notificationId: string;
  residentPhone: string;
  residentName: string;
  pickupUrl: string;
}

export interface PickupConfirmationInput {
  notificationId: string;
  residentPhone: string;
  residentName: string;
}

export interface PickupErrorInput {
  notificationId: string;
  residentPhone: string;
  residentName: string;
}

/**
 * Abstração de notificação. O domínio nunca conhece a API da Meta, template
 * aprovado, ou qualquer detalhe de provedor — só este contrato. Antes de
 * implementar a integração real, consultar a documentação atualizada da
 * WhatsApp Business API (templates, opt-in, custos, limites, webhooks).
 */
export interface WhatsAppGateway {
  sendDeliveryAvailableNotification(
    input: DeliveryAvailableInput,
  ): Promise<NotificationResult>;
  sendPickupReminder(input: PickupReminderInput): Promise<NotificationResult>;
  sendPickupConfirmation(
    input: PickupConfirmationInput,
  ): Promise<NotificationResult>;
  sendPickupError(input: PickupErrorInput): Promise<NotificationResult>;
}

export const WHATSAPP_GATEWAY = Symbol('WHATSAPP_GATEWAY');
