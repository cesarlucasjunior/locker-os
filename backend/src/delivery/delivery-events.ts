export const DELIVERY_STORED_EVENT = 'delivery.stored';
export const PICKUP_LINK_REGENERATED_EVENT = 'delivery.pickup_link_regenerated';

export interface DeliveryStoredEvent {
  deliveryId: string;
  tenantId: string;
  /** Token bruto do pickup — nunca persistido, só passa em memória até a notificação ser enviada. */
  pickupToken: string;
}

export interface PickupLinkRegeneratedEvent {
  deliveryId: string;
  tenantId: string;
  /** Token bruto do pickup — nunca persistido, só passa em memória até a notificação ser enviada. */
  pickupToken: string;
}
