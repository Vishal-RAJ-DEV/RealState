import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

async function main() {
  const args = process.argv.slice(2);
  const [action, id, flag] = args;
  if (!["grant", "revoke"].includes(action) || !id?.trim() || id.startsWith("-") ||
      args.length > 3 || (args.length === 3 && flag !== "--apply")) {
    throw new Error("Usage");
  }
  if (!process.env.DIRECT_URL) throw new Error("Configuration");

  const client = new pg.Client({ connectionString: process.env.DIRECT_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const grant = action === "grant";
    const source = grant ? "USER" : "ADMIN";
    const target = grant ? "ADMIN" : "USER";
    // Use exactly the same eligibility check for preview and execution.
    // Revoke is always possible, even if email verification was withdrawn.
    const condition = `WHERE id = $1 AND role = $2 AND ($3::boolean = false OR "emailVerified" IS NOT NULL)`;
    const statement = flag === "--apply"
      ? `UPDATE "User" SET role = $4, "updatedAt" = now() ${condition} RETURNING role`
      : `SELECT role FROM "User" ${condition}`;
    const values = [id, source, grant];
    if (flag === "--apply") values.push(target);
    const result = await client.query(statement, values);
    if (result.rowCount !== 1) {
      console.error("No eligible account. Check the exact user ID, current role and email verification.");
      process.exitCode = 1;
      return;
    }
    console.log(flag === "--apply"
      ? `Role changed to ${target}. Existing sessions have been invalidated.`
      : `Preview only. Eligible for ${source} to ${target}. No changes made.`);
  } finally {
    await client.end();
  }
}

main().catch(error => {
  console.error(error.message === "Usage"
    ? "Usage: npm run admin:role -- grant|revoke USER_ID [--apply]"
    : "Could not manage account role. Check DIRECT_URL, permissions and migrations.");
  process.exitCode = 1;
});
