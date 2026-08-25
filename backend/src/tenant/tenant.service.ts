import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PlanCode } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { hashPassword } from '../common/crypto/password.util';
import { CreateTenantDto } from './dto/create-tenant.dto';

@Injectable()
export class TenantService {
  constructor(private readonly prisma: PrismaService) {}

  async createTenant(dto: CreateTenantDto) {
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) {
      throw new ConflictException('Já existe um tenant com esse slug.');
    }

    const plan = await this.prisma.plan.findUnique({
      where: { code: dto.planCode ?? 'STARTER' },
    });
    if (!plan) {
      throw new NotFoundException(
        `Plano ${dto.planCode ?? 'STARTER'} não encontrado — rode o seed.`,
      );
    }

    const passwordHash = await hashPassword(dto.adminPassword);

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        users: {
          create: {
            email: dto.adminEmail,
            passwordHash,
            role: 'TENANT_ADMIN',
          },
        },
        subscription: {
          create: { planId: plan.id },
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        createdAt: true,
      },
    });

    return tenant;
  }

  findAll() {
    return this.prisma.tenant.findMany({
      include: { subscription: { include: { plan: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async changePlan(tenantId: string, planCode: PlanCode) {
    const plan = await this.prisma.plan.findUnique({
      where: { code: planCode },
    });
    if (!plan) {
      throw new NotFoundException(`Plano ${planCode} não encontrado.`);
    }

    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
    });
    if (!subscription) {
      throw new NotFoundException(
        'Tenant sem assinatura — não deveria acontecer.',
      );
    }

    // Não deixa trocar pra um plano cujo limite já foi ultrapassado pelo uso atual.
    if (plan.maxLockers !== null) {
      const lockerCount = await this.prisma.locker.count({
        where: { tenantId },
      });
      if (lockerCount > plan.maxLockers) {
        throw new ConflictException(
          `Tenant já tem ${lockerCount} lockers, acima do limite de ${plan.maxLockers} do plano ${plan.name}.`,
        );
      }
    }

    return this.prisma.subscription.update({
      where: { tenantId },
      data: { planId: plan.id },
      include: { plan: true },
    });
  }

  getSubscription(tenantId: string) {
    return this.prisma.subscription.findUniqueOrThrow({
      where: { tenantId },
      include: { plan: true },
    });
  }
}
