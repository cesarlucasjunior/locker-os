import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
  ) {}

  /**
   * Registra um evento de auditoria. `metadata` nunca deve conter tokens ou
   * outros dados sensíveis em texto puro — passe apenas hashes/identificadores.
   */
  async record(
    eventType: string,
    entityType: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        tenantId: this.tenantContext.getTenantId(),
        actorType: 'USER',
        actorId: this.tenantContext.getUserId(),
        eventType,
        entityType,
        entityId,
        metadata: metadata as Prisma.InputJsonValue,
      },
    });
  }
}
