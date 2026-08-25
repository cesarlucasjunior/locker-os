import { Role } from '@prisma/client';

export interface AuthenticatedUser {
  userId: string;
  tenantId: string | null;
  role: Role;
}
