export const DELIVERY_PICKED_UP_EVENT = 'delivery.picked_up';
export const PICKUP_FAILED_EVENT = 'pickup.failed';

export interface DeliveryPickedUpEvent {
  deliveryId: string;
  tenantId: string;
}

export interface PickupFailedEvent {
  deliveryId: string;
  tenantId: string;
  reason?: string;
}
