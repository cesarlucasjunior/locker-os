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
   * Registra um evento de auditoria disparado por um usuário autenticado
   * (staff). `metadata` nunca deve conter tokens ou outros dados sensíveis
   * em texto puro — passe apenas hashes/identificadores.
   */
  async record(
    eventType: string,
    entityType: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.persist({
      tenantId: this.tenantContext.getTenantId(),
      actorType: 'USER',
      actorId: this.tenantContext.getUserId(),
      eventType,
      entityType,
      entityId,
      metadata,
    });
  }

  /**
   * Registra um evento de auditoria disparado por um fluxo sem usuário
   * autenticado (ex: pickup público via token de retirada) — não há
   * TenantContext disponível, então tenantId precisa vir explícito de quem
   * chama (derivado da entidade envolvida, não de input do cliente).
   */
  async recordUnauthenticated(
    eventType: string,
    entityType: string,
    entityId: string,
    tenantId: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.persist({
      tenantId,
      actorType: 'RESIDENT_TOKEN',
      actorId: null,
      eventType,
      entityType,
      entityId,
      metadata,
    });
  }

  /**
   * Registra um evento de auditoria disparado pelo próprio sistema, fora de
   * qualquer requisição (ex: reação a um evento de domínio via event
   * emitter, como o envio de uma notificação). Nunca assume que há um
   * TenantContext ativo, mesmo que o listener tenha sido originado dentro
   * de uma requisição autenticada — o disparo pode ser assíncrono.
   */
  async recordSystem(
    eventType: string,
    entityType: string,
    entityId: string,
    tenantId: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.persist({
      tenantId,
      actorType: 'SYSTEM',
      actorId: null,
      eventType,
      entityType,
      entityId,
      metadata,
    });
  }

  findAll(filters: { entityType?: string; eventType?: string }) {
    return this.prisma.auditEvent.findMany({
      where: {
        tenantId: this.tenantContext.requireTenantId(),
        ...filters,
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  private async persist(params: {
    tenantId: string | null;
    actorType: string;
    actorId: string | null;
    eventType: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.prisma.auditEvent.create({
      data: {
        tenantId: params.tenantId,
        actorType: params.actorType,
        actorId: params.actorId,
        eventType: params.eventType,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: params.metadata as Prisma.InputJsonValue,
      },
    });
  }
}
