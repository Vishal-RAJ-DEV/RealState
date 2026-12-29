import "server-only";
import { getCurrentDbUser } from "./current-user";
import { can } from "./permissions";
import { db } from "./prisma";

// The page and API share this guard. Auth.js reloads the role and session
// version from PostgreSQL on each request, including session updates.
export async function readAdminOverview() {
  const user = await getCurrentDbUser();
  if (!user) return { status: 401 } as const;
  if (!can(user, "overview:read")) return { status: 403 } as const;

  const [accounts, activeListings, inquiries] = await db.$transaction([
    db.user.count(),
    db.property.count({ where: { status: "ACTIVE" } }),
    db.lead.count(),
  ]);
  return { status: 200, data: { accounts, activeListings, inquiries } } as const;
}
