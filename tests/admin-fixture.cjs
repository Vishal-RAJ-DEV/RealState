// A temporary account for the browser suite. Never alter a seed account or
// use a shared password for an elevated role.
const { Client } = require("pg");
const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");

async function main() {
  const url = new URL(process.env.DIRECT_URL);
  if (process.env.AUDIT_DISPOSABLE !== "yes" || process.env.NODE_ENV === "production" ||
      process.env.DIRECT_URL !== process.env.DATABASE_URL || url.hostname !== "127.0.0.1" ||
      url.port !== "55439" || url.pathname !== "/propfinder_test" || url.search || url.hash) {
    throw new Error("Use the disposable local CI database");
  }
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    const [, , action, id] = process.argv;
    if (action === "create") {
      const key = "test-" + randomUUID();
      const password = randomUUID();
      const email = key + "@example.test";
      await client.query(`INSERT INTO "User" (id, name, email, password, "updatedAt")
        VALUES ($1, 'Admin fixture', $2, $3, now())`, [key, email, await bcrypt.hash(password, 10)]);
      const listing = await client.query('SELECT id FROM "Property" LIMIT 1');
      console.log(JSON.stringify({ id: key, email, password, listing: listing.rows[0].id }));
    } else {
      if (!/^test-[0-9a-f-]{36}$/.test(id)) throw new Error("Unexpected fixture ID");
      const filter = ' WHERE id = $1 AND email = $2';
      if (!["verify", "remove"].includes(action)) throw new Error("Unknown operation");
      const sql = action === "verify" ? 'UPDATE "User" SET "emailVerified" = now()' : 'DELETE FROM "User"';
      const result = await client.query(sql + filter, [id, id + "@example.test"]);
      if (result.rowCount !== 1) throw new Error("Missing fixture");
    }
  } finally {
    await client.end();
  }
}
main().catch(() => { console.error("Unable to prepare isolated admin test."); process.exitCode = 1; });
