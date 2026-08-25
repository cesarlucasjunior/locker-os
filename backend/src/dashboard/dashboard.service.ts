import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContext } from '../tenant/tenant-context';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContext,
  ) {}

  /** Snapshot operacional do próprio tenant — tela inicial de TENANT_ADMIN/OPERATOR. */
  async getTenantSummary() {
    const tenantId = this.tenantContext.requireTenantId();

    const [lockersTotal, lockersOnline, compartmentGroups, deliveryGroups] =
      await Promise.all([
        this.prisma.locker.count({ where: { tenantId } }),
        this.prisma.locker.count({ where: { tenantId, status: 'ONLINE' } }),
        this.prisma.compartment.groupBy({
          by: ['status'],
          where: { locker: { tenantId } },
          _count: true,
        }),
        this.prisma.delivery.groupBy({
          by: ['status'],
          where: { tenantId },
          _count: true,
        }),
      ]);

    return {
      lockers: {
        total: lockersTotal,
        online: lockersOnline,
        offline: lockersTotal - lockersOnline,
      },
      compartments: Object.fromEntries(
        compartmentGroups.map((g) => [g.status, g._count]),
      ),
      deliveries: Object.fromEntries(
        deliveryGroups.map((g) => [g.status, g._count]),
      ),
    };
  }

  /** Visão agregada cross-tenant — backoffice do SUPER_ADMIN. */
  async getAdminSummary() {
    const [
      tenantsTotal,
      tenantsActive,
      lockersTotal,
      lockersOnline,
      leadsTotal,
      recentLeads,
      subsByPlan,
      plans,
    ] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { status: 'ACTIVE' } }),
      this.prisma.locker.count(),
      this.prisma.locker.count({ where: { status: 'ONLINE' } }),
      this.prisma.lead.count(),
      this.prisma.lead.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
      this.prisma.subscription.groupBy({ by: ['planId'], _count: true }),
      this.prisma.plan.findMany(),
    ]);

    const planCodeById = Object.fromEntries(plans.map((p) => [p.id, p.code]));
    const tenantsByPlan = Object.fromEntries(
      subsByPlan.map((s) => [planCodeById[s.planId] ?? s.planId, s._count]),
    );

    return {
      tenants: {
        total: tenantsTotal,
        active: tenantsActive,
        suspended: tenantsTotal - tenantsActive,
      },
      lockers: { total: lockersTotal, online: lockersOnline },
      leads: { total: leadsTotal, recent: recentLeads },
      tenantsByPlan,
    };
  }
}
