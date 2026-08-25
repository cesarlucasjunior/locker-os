import { TenantContext } from './tenant-context';

describe('TenantContext', () => {
  let tenantContext: TenantContext;

  beforeEach(() => {
    tenantContext = new TenantContext();
  });

  it('throws when accessed outside of a request scope', () => {
    expect(() => tenantContext.getTenantId()).toThrow(/fora de uma requisição/);
  });

  it('scopes tenantId/userId/role to the current run()', () => {
    tenantContext.run(
      { tenantId: 'tenant-a', userId: 'user-1', role: 'TENANT_ADMIN' },
      () => {
        expect(tenantContext.getTenantId()).toBe('tenant-a');
        expect(tenantContext.getUserId()).toBe('user-1');
        expect(tenantContext.getRole()).toBe('TENANT_ADMIN');
        expect(tenantContext.requireTenantId()).toBe('tenant-a');
      },
    );
  });

  it('never leaks context between concurrent runs (tenant isolation)', async () => {
    const seenA: (string | null)[] = [];
    const seenB: (string | null)[] = [];

    const runA = new Promise<void>((resolve) => {
      void tenantContext.run(
        { tenantId: 'tenant-a', userId: 'u1', role: 'OPERATOR' },
        async () => {
          await new Promise((r) => setTimeout(r, 10));
          seenA.push(tenantContext.getTenantId());
          resolve();
        },
      );
    });

    const runB = new Promise<void>((resolve) => {
      tenantContext.run(
        { tenantId: 'tenant-b', userId: 'u2', role: 'OPERATOR' },
        () => {
          seenB.push(tenantContext.getTenantId());
          resolve();
        },
      );
    });

    await Promise.all([runA, runB]);

    expect(seenA).toEqual(['tenant-a']);
    expect(seenB).toEqual(['tenant-b']);
  });

  it('requireTenantId() throws for SUPER_ADMIN with no tenant', () => {
    tenantContext.run(
      { tenantId: null, userId: 'super-1', role: 'SUPER_ADMIN' },
      () => {
        expect(() => tenantContext.requireTenantId()).toThrow(
          /exige um tenant/,
        );
      },
    );
  });
});
