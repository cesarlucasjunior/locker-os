export interface OpenCompartmentParams {
  tenantId: string;
  lockerId: string;
  compartmentId: string;
  /** Idempotency key: reenviar o mesmo commandId nunca reprocessa o comando. */
  commandId: string;
}

export interface OpenCompartmentResult {
  accepted: boolean;
  status: 'SENT' | 'FAILED';
  reason?: string;
}

export interface HardwareStatus {
  online: boolean;
  lastSeenAt: Date | null;
}

/**
 * Abstração de hardware. O domínio nunca conhece MQTT, HTTP, fabricante ou
 * protocolo proprietário — só esta interface. Implementações concretas
 * (VirtualLockerGateway, e futuramente HttpHardwareGateway/MqttHardwareGateway)
 * ficam isoladas na camada de infraestrutura.
 */
export interface HardwareGateway {
  openCompartment(
    params: OpenCompartmentParams,
  ): Promise<OpenCompartmentResult>;
  getLockerStatus(lockerId: string): Promise<HardwareStatus>;
}

export const HARDWARE_GATEWAY = Symbol('HARDWARE_GATEWAY');
