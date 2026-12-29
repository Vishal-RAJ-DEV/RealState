import type { UserRole } from "@prisma/client";

export type Permission = "overview:read";

const permissions: Record<UserRole, readonly Permission[]> = {
  USER: [],
  ADMIN: ["overview:read"],
};

type Principal = { role: UserRole; verified: boolean };

export function can(user: Principal | null | undefined, permission: Permission): boolean {
  if (user?.verified !== true || !Object.hasOwn(permissions, user.role)) return false;
  return permissions[user.role].includes(permission);
}
