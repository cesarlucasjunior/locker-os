import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantContextStore {
  tenantId: string | null;
  userId: string;
  role: string;
}

@Injectable()
export class TenantContext {
  private readonly als = new AsyncLocalStorage<TenantContextStore>();

  run<T>(store: TenantContextStore, callback: () => T): T {
    return this.als.run(store, callback);
  }

  private get store(): TenantContextStore {
    const store = this.als.getStore();
    if (!store) {
      throw new Error(
        'TenantContext acessado fora de uma requisição autenticada. ' +
          'Confirme que o TenantContextInterceptor está ativo para esta rota.',
      );
    }
    return store;
  }

  getTenantId(): string | null {
    return this.store.tenantId;
  }

  /** Usa quando a rota exige um tenant (não é acessível por SUPER_ADMIN fora de um tenant). */
  requireTenantId(): string {
    const { tenantId } = this.store;
    if (!tenantId) {
      throw new Error(
        'Esta operação exige um tenant no contexto, mas nenhum foi encontrado.',
      );
    }
    return tenantId;
  }

  getUserId(): string {
    return this.store.userId;
  }

  getRole(): string {
    return this.store.role;
  }
}
