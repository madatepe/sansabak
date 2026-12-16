import { Role } from '@prisma/client';

export type AuthUser = {
  userId: string;
  tenantId: string;
  membershipId: string;
  role: Role;
  supplierId: string | null;
  email: string;
  name: string;
  publicCode: string;
  tenantSlug: string;
};
