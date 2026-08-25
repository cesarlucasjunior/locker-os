import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { HARDWARE_GATEWAY } from '../hardware/hardware-gateway.interface';
import type { HardwareGateway } from '../hardware/hardware-gateway.interface';
import { PickupTokenService } from './pickup-token.service';
import { PICKUP_FAILED_EVENT } from './pickup-events';
import type { PickupFailedEvent } from './pickup-events';

const AUTHORIZATION_TTL_MS = 2 * 60 * 1000; // 2 minutos
const ACTIVE_STATUSES = [
  'AUTHORIZED',
  'OPEN_COMMAND_SENT',
  'DOOR_OPENED',
] as const;

// Mensagem única pra todo caso de token inválido/expirado/revogado ou
// entrega em estado que não permite retirada — nunca diferenciar o motivo
// pro cliente (evita enumeração de entregas/tenants).
const INVALID_LINK_MESSAGE = 'Link inválido ou expirado.';

@Injectable()
export class PickupAuthorizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pickupTokenService: PickupTokenService,
    private readonly auditService: AuditService,
    @Inject(HARDWARE_GATEWAY) private readonly hardwareGateway: HardwareGateway,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** Prévia pública: só o mínimo pra mostrar a tela de retirada. */
  async preview(rawToken: string) {
    const { delivery } = await this.loadValidDelivery(rawToken);

    return {
      condominiumName: delivery.condominium.name,
      compartmentCode: delivery.compartment?.code ?? null,
      deliveryStatus: delivery.status,
    };
  }

  async authorize(rawToken: string) {
    const { pickupToken, delivery } = await this.loadValidDelivery(rawToken);

    if (
      delivery.status !== 'STORED' ||
      !delivery.compartmentId ||
      !delivery.compartment
    ) {
      throw new NotFoundException(INVALID_LINK_MESSAGE);
    }

    await this.auditService.recordUnauthenticated(
      'PICKUP_ATTEMPTED',
      'Delivery',
      delivery.id,
      delivery.tenantId,
    );

    // Best-effort, não atômico: duas requisições verdadeiramente simultâneas
    // podem ambas passar por aqui e criar duas autorizações. Diferente da
    // alocação de compartimento (FOR UPDATE SKIP LOCKED) e dos comandos de
    // hardware (constraint única), essa checagem não é propriedade de
    // segurança — o pior caso é reabrir o compartimento de novo, o que é
    // inofensivo. Cobre o caso real de duplo toque (segunda requisição chega
    // depois que a primeira já commitou).
    const existingActive = await this.prisma.pickupAuthorization.findFirst({
      where: {
        deliveryId: delivery.id,
        status: { in: [...ACTIVE_STATUSES] },
        expiresAt: { gt: new Date() },
      },
      orderBy: { authorizedAt: 'desc' },
    });
    if (existingActive) {
      return {
        status: existingActive.status,
        authorizationId: existingActive.id,
      };
    }

    const authorization = await this.prisma.pickupAuthorization.create({
      data: {
        deliveryId: delivery.id,
        pickupTokenId: pickupToken.id,
        status: 'AUTHORIZED',
        expiresAt: new Date(Date.now() + AUTHORIZATION_TTL_MS),
      },
    });

    await this.auditService.recordUnauthenticated(
      'PICKUP_AUTHORIZED',
      'Delivery',
      delivery.id,
      delivery.tenantId,
    );

    const commandId = randomUUID();
    const result = await this.hardwareGateway.openCompartment({
      tenantId: delivery.tenantId,
      lockerId: delivery.compartment.lockerId,
      compartmentId: delivery.compartmentId,
      commandId,
    });

    if (!result.accepted) {
      await this.prisma.pickupAuthorization.update({
        where: { id: authorization.id },
        data: { status: 'FAILED', failureReason: result.reason, commandId },
      });

      this.eventEmitter.emit(PICKUP_FAILED_EVENT, {
        deliveryId: delivery.id,
        tenantId: delivery.tenantId,
        reason: result.reason,
      } satisfies PickupFailedEvent);

      return { status: 'FAILED', reason: result.reason };
    }

    await this.prisma.$transaction([
      this.prisma.pickupAuthorization.update({
        where: { id: authorization.id },
        data: { status: 'OPEN_COMMAND_SENT', commandId },
      }),
      this.prisma.delivery.update({
        where: { id: delivery.id },
        data: { status: 'PICKUP_PENDING' },
      }),
    ]);

    await this.auditService.recordUnauthenticated(
      'HARDWARE_COMMAND_SENT',
      'Delivery',
      delivery.id,
      delivery.tenantId,
    );

    return { status: 'OPEN_COMMAND_SENT', authorizationId: authorization.id };
  }

  private async loadValidDelivery(rawToken: string) {
    const pickupToken = await this.pickupTokenService.validate(rawToken);
    if (!pickupToken) {
      throw new NotFoundException(INVALID_LINK_MESSAGE);
    }

    const delivery = await this.prisma.delivery.findUnique({
      where: { id: pickupToken.deliveryId },
      include: { condominium: true, compartment: true },
    });
    if (!delivery) {
      throw new NotFoundException(INVALID_LINK_MESSAGE);
    }

    return { pickupToken, delivery };
  }
}
