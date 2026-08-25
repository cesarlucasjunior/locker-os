import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';
import { CreateCondominiumDto } from './dto/create-condominium.dto';
import { UpdateCondominiumDto } from './dto/update-condominium.dto';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Injectable()
export class CondominiumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
  ) {}

  createCondominium(dto: CreateCondominiumDto) {
    return this.prisma.condominium.create({
      data: { ...dto, tenantId: this.tenantContext.requireTenantId() },
    });
  }

  findAllCondominiums() {
    return this.prisma.condominium.findMany({
      where: { tenantId: this.tenantContext.requireTenantId() },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findCondominium(id: string) {
    const condominium = await this.prisma.condominium.findFirst({
      where: { id, tenantId: this.tenantContext.requireTenantId() },
    });
    if (!condominium) {
      throw new NotFoundException('Condomínio não encontrado.');
    }
    return condominium;
  }

  async updateCondominium(id: string, dto: UpdateCondominiumDto) {
    await this.findCondominium(id);
    return this.prisma.condominium.update({ where: { id }, data: dto });
  }

  async removeCondominium(id: string) {
    await this.findCondominium(id);
    await this.prisma.condominium.delete({ where: { id } });
  }

  async createUnit(condominiumId: string, dto: CreateUnitDto) {
    await this.findCondominium(condominiumId);
    try {
      return await this.prisma.unit.create({
        data: { condominiumId, identifier: dto.identifier },
      });
    } catch {
      throw new ConflictException(
        'Já existe uma unidade com esse identificador neste condomínio.',
      );
    }
  }

  async findUnitsByCondominium(condominiumId: string) {
    await this.findCondominium(condominiumId);
    return this.prisma.unit.findMany({
      where: { condominiumId },
      orderBy: { identifier: 'asc' },
    });
  }

  async findUnit(id: string) {
    const unit = await this.prisma.unit.findFirst({
      where: {
        id,
        condominium: { tenantId: this.tenantContext.requireTenantId() },
      },
    });
    if (!unit) {
      throw new NotFoundException('Unidade não encontrada.');
    }
    return unit;
  }

  async updateUnit(id: string, dto: UpdateUnitDto) {
    await this.findUnit(id);
    return this.prisma.unit.update({ where: { id }, data: dto });
  }

  async removeUnit(id: string) {
    await this.findUnit(id);
    await this.prisma.unit.delete({ where: { id } });
  }
}
