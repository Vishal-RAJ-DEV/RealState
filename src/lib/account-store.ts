import { db } from "./prisma";
import { canLinkGoogle } from "./account";

export const publicProfile = {
  id: true, name: true, email: true, phone: true, image: true,
} as const;

// New addresses are canonical. Prefer an exact match for legacy mixed-case accounts.
// Never guess between two old accounts which differ only in capitalization.
export async function findAccount(email: string) {
  const exact = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (exact) return exact;
  const matches = await db.user.findMany({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true }, take: 2,
  });
  return matches.length === 1 ? matches[0] : null;
}

export async function googleAccount(providerAccountId: string, email: string, name?: string | null, image?: string | null) {
  const provider = "google";
  const linked = await db.account.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    select: { userId: true },
  });
  if (linked) return linked.userId;

  const existing = await findAccount(email);
  const account = { provider, providerAccountId, type: "oidc" };
  if (existing) {
    const user = await db.user.findUniqueOrThrow({
      where: { id: existing.id },
      select: { password: true, accounts: { where: { provider }, select: { id: true } } },
    });
    if (!canLinkGoogle(!!user.password, user.accounts.length)) return null;
    await db.user.update({ where: { id: existing.id }, data: { emailVerified: new Date(), accounts: { create: account } } });
    return existing.id;
  }
  const user = await db.user.create({
    data: {
      name: name || email.split("@")[0], email, emailVerified: new Date(), image,
      accounts: { create: account },
    },
    select: { id: true },
  });
  return user.id;
}
