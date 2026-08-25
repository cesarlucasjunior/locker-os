export const DELIVERY_STORED_EVENT = 'delivery.stored';

export interface DeliveryStoredEvent {
  deliveryId: string;
  tenantId: string;
  /** Token bruto do pickup — nunca persistido, só passa em memória até a notificação ser enviada. */
  pickupToken: string;
}
