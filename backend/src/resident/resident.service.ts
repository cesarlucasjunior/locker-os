import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';
import { CondominiumService } from '../condominium/condominium.service';
import { CreateResidentDto } from './dto/create-resident.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';

@Injectable()
export class ResidentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
    private readonly condominiumService: CondominiumService,
  ) {}

  async create(dto: CreateResidentDto) {
    // findUnit já garante que a unidade pertence ao tenant autenticado.
    await this.condominiumService.findUnit(dto.unitId);

    return this.prisma.resident.create({
      data: {
        tenantId: this.tenantContext.requireTenantId(),
        unitId: dto.unitId,
        name: dto.name,
        phone: dto.phone,
        whatsappOptIn: dto.whatsappOptIn ?? false,
      },
    });
  }

  findAllByUnit(unitId: string) {
    if (!unitId) {
      throw new BadRequestException('Query param "unitId" é obrigatório.');
    }
    return this.prisma.resident.findMany({
      where: { unitId, tenantId: this.tenantContext.requireTenantId() },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const resident = await this.prisma.resident.findFirst({
      where: { id, tenantId: this.tenantContext.requireTenantId() },
    });
    if (!resident) {
      throw new NotFoundException('Morador não encontrado.');
    }
    return resident;
  }

  async update(id: string, dto: UpdateResidentDto) {
    await this.findOne(id);
    return this.prisma.resident.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.resident.delete({ where: { id } });
  }
}
