import { createHash } from "node:crypto";
import { db } from "./prisma";

// One fixed 15-minute window per action and account, shared across server instances.
export async function allow(action: string, subject: string, limit: number) {
  const key = createHash("sha256").update(action + ":" + subject.trim().toLowerCase()).digest("hex");
  const rows = await db.$queryRaw<{ attempts: number }[]>`
    INSERT INTO "AuthLimit" ("key", "attempts", "expires")
    VALUES (${key}, 1, CURRENT_TIMESTAMP + INTERVAL '15 minutes')
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE WHEN "AuthLimit"."expires" <= CURRENT_TIMESTAMP THEN 1 ELSE "AuthLimit"."attempts" + 1 END,
      "expires" = CASE WHEN "AuthLimit"."expires" <= CURRENT_TIMESTAMP
        THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes' ELSE "AuthLimit"."expires" END
    RETURNING "attempts"`;
  if (Math.random() < 0.02) {
    await db.authLimit.deleteMany({ where: { expires: { lt: new Date() } } });
  }
  return rows[0].attempts <= limit;
}
