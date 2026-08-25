import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';
import { hashPassword } from '../common/crypto/password.util';
import { AuditService } from '../audit/audit.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
    private readonly auditService: AuditService,
  ) {}

  findAll() {
    return this.prisma.user.findMany({
      where: { tenantId: this.tenantContext.requireTenantId() },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(dto: CreateUserDto) {
    const tenantId = this.tenantContext.requireTenantId();

    const existing = await this.prisma.user.findFirst({
      where: { tenantId, email: dto.email },
    });
    if (existing) {
      throw new ConflictException(
        'Já existe um usuário com esse e-mail neste tenant.',
      );
    }

    const user = await this.prisma.user.create({
      data: {
        tenantId,
        email: dto.email,
        passwordHash: await hashPassword(dto.password),
        role: dto.role,
      },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.auditService.record('USER_CREATED', 'User', user.id, {
      role: user.role,
    });

    return user;
  }

  async setActive(id: string, isActive: boolean) {
    const tenantId = this.tenantContext.requireTenantId();
    const user = await this.prisma.user.findFirst({ where: { id, tenantId } });
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    if (user.id === this.tenantContext.getUserId() && !isActive) {
      throw new ForbiddenException(
        'Você não pode desativar sua própria conta.',
      );
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.auditService.record(
      isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
      'User',
      id,
    );

    return updated;
  }
}
