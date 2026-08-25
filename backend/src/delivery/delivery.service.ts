import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DeliveryStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';
import { PickupTokenService } from '../pickup/pickup-token.service';
import { AuditService } from '../audit/audit.service';
import { CreateDeliveryDto } from './dto/create-delivery.dto';
import { compatibleSizes } from './compatible-sizes.util';
import {
  DELIVERY_STORED_EVENT,
  PICKUP_LINK_REGENERATED_EVENT,
} from './delivery-events';
import type {
  DeliveryStoredEvent,
  PickupLinkRegeneratedEvent,
} from './delivery-events';

const CANCELLABLE_STATUSES: DeliveryStatus[] = [
  'CREATED',
  'ALLOCATED',
  'STORED',
];

const REGENERATABLE_STATUSES: DeliveryStatus[] = ['STORED', 'PICKUP_PENDING'];

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
    private readonly pickupTokenService: PickupTokenService,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(dto: CreateDeliveryDto) {
    const tenantId = this.tenantContext.requireTenantId();

    const resident = await this.prisma.resident.findFirst({
      where: { id: dto.residentId, tenantId },
      include: { unit: true },
    });
    if (!resident) {
      throw new NotFoundException('Morador não encontrado.');
    }

    const delivery = await this.prisma.$transaction(async (tx) => {
      const created = await tx.delivery.create({
        data: {
          tenantId,
          condominiumId: resident.unit.condominiumId,
          unitId: resident.unitId,
          residentId: resident.id,
          size: dto.size,
          description: dto.description,
          status: 'CREATED',
        },
      });

      const sizes = compatibleSizes(dto.size);
      const candidates = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT c.id
        FROM compartments c
        JOIN lockers l ON l.id = c.locker_id
        WHERE l.condominium_id = ${resident.unit.condominiumId}
          AND l.status = 'ONLINE'
          AND c.status = 'AVAILABLE'
          AND c.size::text = ANY(${sizes}::text[])
        ORDER BY CASE c.size WHEN 'S' THEN 1 WHEN 'M' THEN 2 WHEN 'L' THEN 3 END ASC
        LIMIT 1
        FOR UPDATE OF c SKIP LOCKED
      `);

      if (candidates.length === 0) {
        return tx.delivery.update({
          where: { id: created.id },
          data: { status: 'FAILED' },
        });
      }

      const compartmentId = candidates[0].id;
      await tx.compartment.update({
        where: { id: compartmentId },
        data: { status: 'RESERVED' },
      });

      return tx.delivery.update({
        where: { id: created.id },
        data: { status: 'ALLOCATED', compartmentId, allocatedAt: new Date() },
      });
    });

    await this.auditService.record(
      'DELIVERY_CREATED',
      'Delivery',
      delivery.id,
      {
        status: delivery.status,
        compartmentId: delivery.compartmentId,
      },
    );

    return delivery;
  }

  findAll(filters: {
    status?: DeliveryStatus;
    unitId?: string;
    condominiumId?: string;
  }) {
    return this.prisma.delivery.findMany({
      where: { tenantId: this.tenantContext.requireTenantId(), ...filters },
      include: { resident: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const delivery = await this.prisma.delivery.findFirst({
      where: { id, tenantId: this.tenantContext.requireTenantId() },
      include: { resident: { select: { name: true } } },
    });
    if (!delivery) {
      throw new NotFoundException('Entrega não encontrada.');
    }
    return delivery;
  }

  async markStored(id: string) {
    const delivery = await this.findOne(id);
    if (delivery.status !== 'ALLOCATED' || !delivery.compartmentId) {
      throw new ConflictException(
        `Entrega precisa estar ALLOCATED para ser marcada como STORED (status atual: ${delivery.status}).`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.compartment.update({
        where: { id: delivery.compartmentId! },
        data: { status: 'OCCUPIED' },
      });
      return tx.delivery.update({
        where: { id },
        data: { status: 'STORED', storedAt: new Date() },
      });
    });

    const pickupToken = await this.pickupTokenService.generateForDelivery(id);

    await this.auditService.record('DELIVERY_STORED', 'Delivery', id);
    await this.auditService.record('PICKUP_LINK_GENERATED', 'Delivery', id, {
      expiresAt: pickupToken.expiresAt,
    });

    this.eventEmitter.emit(DELIVERY_STORED_EVENT, {
      deliveryId: id,
      tenantId: delivery.tenantId,
      pickupToken: pickupToken.token,
    } satisfies DeliveryStoredEvent);

    return { delivery: updated, pickupToken };
  }

  /**
   * Gera um novo link de retirada pra uma entrega que já está STORED (ou
   * PICKUP_PENDING) e cujo link original se perdeu — o token bruto nunca é
   * recuperável depois de emitido (só o hash é persistido), então perder o
   * link significa precisar de um novo, não recuperar o antigo.
   */
  async regeneratePickupLink(id: string) {
    const delivery = await this.findOne(id);
    if (!REGENERATABLE_STATUSES.includes(delivery.status)) {
      throw new ConflictException(
        `Entrega no status ${delivery.status} não tem link de retirada pra regenerar.`,
      );
    }

    const pickupToken = await this.pickupTokenService.generateForDelivery(id);

    await this.auditService.record('PICKUP_LINK_GENERATED', 'Delivery', id, {
      expiresAt: pickupToken.expiresAt,
      regenerated: true,
    });

    this.eventEmitter.emit(PICKUP_LINK_REGENERATED_EVENT, {
      deliveryId: id,
      tenantId: delivery.tenantId,
      pickupToken: pickupToken.token,
    } satisfies PickupLinkRegeneratedEvent);

    return { pickupToken };
  }

  async cancel(id: string) {
    const delivery = await this.findOne(id);
    if (!CANCELLABLE_STATUSES.includes(delivery.status)) {
      throw new ConflictException(
        `Entrega no status ${delivery.status} não pode ser cancelada.`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (delivery.compartmentId) {
        await tx.compartment.update({
          where: { id: delivery.compartmentId },
          data: { status: 'AVAILABLE' },
        });
      }
      return tx.delivery.update({
        where: { id },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      });
    });

    await this.pickupTokenService.revokeForDelivery(id);
    await this.auditService.record('DELIVERY_CANCELLED', 'Delivery', id, {
      previousStatus: delivery.status,
    });

    return updated;
  }
}
