import { tokenStore } from "./token-store";
import type {
  AdminSummary,
  AuditEvent,
  AuthenticatedUser,
  Compartment,
  Condominium,
  Delivery,
  Lead,
  Locker,
  LockerWithCompartments,
  MarkStoredResult,
  OpenCompartmentResult,
  PlanCode,
  Resident,
  StaffUser,
  Subscription,
  Tenant,
  TenantSummary,
  Unit,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as TokenPair;
    tokenStore.setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

async function request<T>(path: string, options: RequestInit = {}, allowRetry = true): Promise<T> {
  const accessToken = tokenStore.getAccessToken();
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (res.status === 401 && allowRetry && tokenStore.getRefreshToken()) {
    const refreshed = await tryRefresh();
    if (refreshed) return request<T>(path, options, false);
    tokenStore.clear();
    // Fora de um componente React aqui (é um módulo puro), sem acesso a
    // useRouter — um reload completo é aceitável nesse caso raro (sessão
    // expirada) e garante que todo estado em memória seja limpo.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError(401, "Sessão expirada.");
  }

  if (!res.ok) {
    const body: unknown = await res.json().catch(() => ({}));
    const message =
      body && typeof body === "object" && "message" in body
        ? String((body as { message: unknown }).message)
        : `Erro ${res.status}`;
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  async login(email: string, password: string, tenantSlug?: string): Promise<TokenPair> {
    const pair = await request<TokenPair>(
      "/auth/login",
      { method: "POST", body: JSON.stringify({ email, password, tenantSlug: tenantSlug || undefined }) },
      false,
    );
    tokenStore.setTokens(pair.accessToken, pair.refreshToken);
    return pair;
  },

  async logout(): Promise<void> {
    const refreshToken = tokenStore.getRefreshToken();
    tokenStore.clear();
    if (refreshToken) {
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => undefined);
    }
  },

  me: () => request<AuthenticatedUser>("/auth/me"),

  createTenant: (input: {
    name: string;
    slug: string;
    adminEmail: string;
    adminPassword: string;
    planCode?: PlanCode;
  }) => request<Tenant>("/tenants", { method: "POST", body: JSON.stringify(input) }),
  listTenants: () => request<Tenant[]>("/tenants"),
  changeTenantPlan: (id: string, planCode: PlanCode) =>
    request<Subscription>(`/tenants/${id}/plan`, {
      method: "PATCH",
      body: JSON.stringify({ planCode }),
    }),
  getMySubscription: () => request<Subscription>("/tenants/me/subscription"),

  listCondominiums: () => request<Condominium[]>("/condominiums"),
  getCondominium: (id: string) => request<Condominium>(`/condominiums/${id}`),
  createCondominium: (input: { name: string; address?: string }) =>
    request<Condominium>("/condominiums", { method: "POST", body: JSON.stringify(input) }),

  listUnits: (condominiumId: string) => request<Unit[]>(`/condominiums/${condominiumId}/units`),
  createUnit: (condominiumId: string, identifier: string) =>
    request<Unit>(`/condominiums/${condominiumId}/units`, {
      method: "POST",
      body: JSON.stringify({ identifier }),
    }),

  listResidents: (unitId: string) => request<Resident[]>(`/residents?unitId=${unitId}`),
  createResident: (input: { unitId: string; name: string; phone: string; whatsappOptIn?: boolean }) =>
    request<Resident>("/residents", { method: "POST", body: JSON.stringify(input) }),

  listLockers: (condominiumId?: string) =>
    request<Locker[]>(condominiumId ? `/lockers?condominiumId=${condominiumId}` : "/lockers"),
  getLocker: (id: string) => request<LockerWithCompartments>(`/lockers/${id}`),
  createLocker: (input: { condominiumId: string; name: string }) =>
    request<Locker>("/lockers", { method: "POST", body: JSON.stringify(input) }),
  setLockerStatus: (id: string, status: "ONLINE" | "OFFLINE") =>
    request<Locker>(`/lockers/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),

  createCompartment: (lockerId: string, input: { code: string; size: "S" | "M" | "L" }) =>
    request<Compartment>(`/lockers/${lockerId}/compartments`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  openCompartment: (compartmentId: string) =>
    request<OpenCompartmentResult>(`/compartments/${compartmentId}/open`, { method: "POST" }),

  listDeliveries: () => request<Delivery[]>("/deliveries"),
  createDelivery: (input: { residentId: string; size: "S" | "M" | "L"; description?: string }) =>
    request<Delivery>("/deliveries", { method: "POST", body: JSON.stringify(input) }),
  markStored: (id: string) =>
    request<MarkStoredResult>(`/deliveries/${id}/mark-stored`, { method: "POST" }),
  regeneratePickupLink: (id: string) =>
    request<{ pickupToken: { token: string; expiresAt: string } }>(
      `/deliveries/${id}/regenerate-pickup-link`,
      { method: "POST" },
    ),
  cancelDelivery: (id: string) => request<Delivery>(`/deliveries/${id}/cancel`, { method: "POST" }),

  listLeads: () => request<Lead[]>("/leads"),

  createLead: (input: {
    name: string;
    company: string;
    email: string;
    whatsapp: string;
    lockerCount?: number;
    operationType: string;
    message?: string;
  }) => request<{ id: string }>("/leads", { method: "POST", body: JSON.stringify(input) }),

  previewPickup: (token: string) =>
    request<{ condominiumName: string; compartmentCode: string | null; deliveryStatus: string }>(
      `/pickup/${token}`,
    ),
  authorizePickup: (token: string) =>
    request<{ status: string; authorizationId?: string; reason?: string }>(
      `/pickup/${token}/authorize`,
      { method: "POST" },
    ),

  listUsers: () => request<StaffUser[]>("/users"),
  createUser: (input: { email: string; password: string; role: "TENANT_ADMIN" | "OPERATOR" }) =>
    request<StaffUser>("/users", { method: "POST", body: JSON.stringify(input) }),
  setUserActive: (id: string, isActive: boolean) =>
    request<StaffUser>(`/users/${id}/active`, { method: "PATCH", body: JSON.stringify({ isActive }) }),

  listAuditEvents: () => request<AuditEvent[]>("/audit-events"),

  getDashboardSummary: () => request<TenantSummary>("/dashboard/summary"),
  getAdminSummary: () => request<AdminSummary>("/dashboard/admin-summary"),
};
