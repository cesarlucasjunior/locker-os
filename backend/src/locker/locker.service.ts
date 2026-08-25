import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';
import { CondominiumService } from '../condominium/condominium.service';
import { HARDWARE_GATEWAY } from '../hardware/hardware-gateway.interface';
import type { HardwareGateway } from '../hardware/hardware-gateway.interface';
import { HardwareEventService } from '../hardware/hardware-event.service';
import { CreateLockerDto } from './dto/create-locker.dto';
import { UpdateLockerDto } from './dto/update-locker.dto';
import { CreateCompartmentDto } from './dto/create-compartment.dto';
import { UpdateCompartmentDto } from './dto/update-compartment.dto';

@Injectable()
export class LockerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
    private readonly condominiumService: CondominiumService,
    @Inject(HARDWARE_GATEWAY) private readonly hardwareGateway: HardwareGateway,
    private readonly hardwareEventService: HardwareEventService,
  ) {}

  async createLocker(dto: CreateLockerDto) {
    // findCondominium já garante que o condomínio pertence ao tenant autenticado.
    await this.condominiumService.findCondominium(dto.condominiumId);
    const tenantId = this.tenantContext.requireTenantId();
    await this.assertUnderLockerLimit(tenantId);

    return this.prisma.locker.create({
      data: {
        tenantId,
        condominiumId: dto.condominiumId,
        name: dto.name,
        manufacturer: dto.manufacturer,
        serialNumber: dto.serialNumber,
      },
    });
  }

  findAllLockers(condominiumId?: string) {
    return this.prisma.locker.findMany({
      where: {
        tenantId: this.tenantContext.requireTenantId(),
        ...(condominiumId ? { condominiumId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findLocker(id: string) {
    const locker = await this.prisma.locker.findFirst({
      where: { id, tenantId: this.tenantContext.requireTenantId() },
      include: { compartments: true },
    });
    if (!locker) {
      throw new NotFoundException('Locker não encontrado.');
    }
    return locker;
  }

  async updateLocker(id: string, dto: UpdateLockerDto) {
    await this.findLocker(id);
    return this.prisma.locker.update({ where: { id }, data: dto });
  }

  async removeLocker(id: string) {
    await this.findLocker(id);
    await this.prisma.locker.delete({ where: { id } });
  }

  async createCompartment(lockerId: string, dto: CreateCompartmentDto) {
    await this.findLocker(lockerId);
    try {
      return await this.prisma.compartment.create({
        data: { lockerId, code: dto.code, size: dto.size },
      });
    } catch {
      throw new ConflictException(
        'Já existe um compartimento com esse código neste locker.',
      );
    }
  }

  async findCompartment(id: string) {
    const compartment = await this.prisma.compartment.findFirst({
      where: { id, locker: { tenantId: this.tenantContext.requireTenantId() } },
    });
    if (!compartment) {
      throw new NotFoundException('Compartimento não encontrado.');
    }
    return compartment;
  }

  async updateCompartment(id: string, dto: UpdateCompartmentDto) {
    await this.findCompartment(id);
    return this.prisma.compartment.update({ where: { id }, data: dto });
  }

  async removeCompartment(id: string) {
    await this.findCompartment(id);
    await this.prisma.compartment.delete({ where: { id } });
  }

  /**
   * Abertura manual por um operador (manutenção, resgate de pacote etc.) —
   * não é o fluxo de retirada do morador, que passa pelo pickup flow (Fase 6)
   * e usa este mesmo gateway com seu próprio commandId.
   */
  async openCompartment(compartmentId: string) {
    const compartment = await this.findCompartment(compartmentId);
    return this.hardwareGateway.openCompartment({
      tenantId: this.tenantContext.requireTenantId(),
      lockerId: compartment.lockerId,
      compartmentId: compartment.id,
      commandId: randomUUID(),
    });
  }

  /**
   * Simula o dispositivo "avisando" que está online/offline — enquanto não
   * existe hardware real com heartbeat próprio, é assim que um operador
   * traz um locker pra ONLINE. Passa pelo mesmo pipeline idempotente de
   * eventos (Fase 5), então gera HardwareEvent/auditoria como qualquer
   * outro evento de hardware.
   */
  async setStatus(id: string, status: 'ONLINE' | 'OFFLINE') {
    await this.findLocker(id);
    await this.hardwareEventService.ingest({
      eventId: randomUUID(),
      lockerId: id,
      type: status,
    });
    return this.findLocker(id);
  }

  private async assertUnderLockerLimit(tenantId: string): Promise<void> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
      include: { plan: true },
    });
    if (!subscription || subscription.plan.maxLockers === null) return;

    const count = await this.prisma.locker.count({ where: { tenantId } });
    if (count >= subscription.plan.maxLockers) {
      throw new ConflictException(
        `Limite de ${subscription.plan.maxLockers} lockers do plano ${subscription.plan.name} atingido.`,
      );
    }
  }
}
