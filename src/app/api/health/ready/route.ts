import { db } from "@/lib/prisma";
import { createReadiness } from "@/lib/readiness";

export const dynamic = "force-dynamic";

const ready = createReadiness(async () => {
  if (!process.env.DATABASE_URL || !(process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET)?.trim()) {
    throw new Error("Missing runtime configuration");
  }
  // Validate the application's database role and key schema columns without
  // reading any customer records. The limits apply only to this transaction.
  await db.$transaction(async tx => {
    await tx.$executeRaw`SET LOCAL statement_timeout = '1000ms'`;
    await tx.$queryRaw`
      SELECT u."sessionVersion", u.role, p.status, l."readAt", a.deleting
      FROM "User" u, "Property" p, "Lead" l, "PhotoUpload" a LIMIT 0`;
  }, { maxWait: 1000, timeout: 1800 });
});

export async function GET() {
  const ok = await ready();
  return Response.json({ status: ok ? "ready" : "unavailable" }, {
    status: ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
