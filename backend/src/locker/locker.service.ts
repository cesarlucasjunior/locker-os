import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';
import { CondominiumService } from '../condominium/condominium.service';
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
  ) {}

  async createLocker(dto: CreateLockerDto) {
    // findCondominium já garante que o condomínio pertence ao tenant autenticado.
    await this.condominiumService.findCondominium(dto.condominiumId);

    return this.prisma.locker.create({
      data: {
        tenantId: this.tenantContext.requireTenantId(),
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
}
