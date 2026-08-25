export type Role = "SUPER_ADMIN" | "TENANT_ADMIN" | "OPERATOR";

export interface AuthenticatedUser {
  userId: string;
  tenantId: string | null;
  role: Role;
}

export type PlanCode = "STARTER" | "PRO" | "ENTERPRISE";

export interface StaffUser {
  id: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actorType: string;
  actorId: string | null;
  eventType: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface TenantSummary {
  lockers: { total: number; online: number; offline: number };
  compartments: Record<string, number>;
  deliveries: Record<string, number>;
}

export interface AdminSummary {
  tenants: { total: number; active: number; suspended: number };
  lockers: { total: number; online: number };
  leads: { total: number; recent: Lead[] };
  tenantsByPlan: Record<string, number>;
}

export interface Plan {
  code: PlanCode;
  name: string;
  maxLockers: number | null;
}

export interface Subscription {
  status: "ACTIVE" | "PAST_DUE" | "CANCELED";
  plan: Plan;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  subscription?: Subscription;
}

export interface Lead {
  id: string;
  name: string;
  company: string;
  email: string;
  whatsapp: string;
  lockerCount: number | null;
  operationType: string;
  message: string | null;
  createdAt: string;
}

export interface Condominium {
  id: string;
  name: string;
  address: string | null;
  timezone: string;
  createdAt: string;
}

export interface Unit {
  id: string;
  condominiumId: string;
  identifier: string;
}

export interface Resident {
  id: string;
  unitId: string;
  name: string;
  phone: string;
  whatsappOptIn: boolean;
}

export type LockerStatus = "ONLINE" | "OFFLINE";
export type CompartmentSize = "S" | "M" | "L";
export type CompartmentStatus =
  | "AVAILABLE"
  | "RESERVED"
  | "OCCUPIED"
  | "OPEN"
  | "OUT_OF_SERVICE";

export interface Locker {
  id: string;
  condominiumId: string;
  name: string;
  manufacturer: string | null;
  serialNumber: string | null;
  status: LockerStatus;
  lastSeenAt: string | null;
}

export interface Compartment {
  id: string;
  lockerId: string;
  code: string;
  size: CompartmentSize;
  status: CompartmentStatus;
}

export interface LockerWithCompartments extends Locker {
  compartments: Compartment[];
}

export type DeliveryStatus =
  | "CREATED"
  | "ALLOCATING"
  | "ALLOCATED"
  | "WAITING_DEPOSIT"
  | "STORED"
  | "NOTIFIED"
  | "PICKUP_PENDING"
  | "PICKED_UP"
  | "EXPIRED"
  | "CANCELLED"
  | "FAILED";

export interface Delivery {
  id: string;
  condominiumId: string;
  unitId: string;
  residentId: string;
  resident?: { name: string };
  compartmentId: string | null;
  size: CompartmentSize;
  description: string | null;
  status: DeliveryStatus;
  createdAt: string;
  storedAt: string | null;
  pickedUpAt: string | null;
}

export interface MarkStoredResult {
  delivery: Delivery;
  pickupToken: { token: string; expiresAt: string };
}

export interface OpenCompartmentResult {
  accepted: boolean;
  status: "SENT" | "FAILED";
  reason?: string;
}
