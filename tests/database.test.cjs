// Run with PostgreSQL tools on PATH or set PG_BIN. Never use an application URL.
const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");
const { randomInt } = require("node:crypto");
const { Client } = require("pg");

const root = mkdtempSync(join(tmpdir(), "propfinder-db-"));
const data = join(root, "data");
const port = randomInt(20000, 50000);
const base = `postgresql://postgres@127.0.0.1:${port}/`;
const prisma = resolve("node_modules/prisma/build/index.js");
const seed = resolve("node_modules/ts-node/dist/bin.js");
const server = join(process.env.PG_BIN || "", "pg_ctl");
let running = false;
let admin;

function command(file, args, options = {}) {
  return execFileSync(file, args, {
    encoding: "utf8", stdio: "pipe", timeout: 90000, ...options,
  });
}

before(async () => {
  command(join(process.env.PG_BIN || "", "initdb"), [
    "-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C",
  ]);
  command(server, ["-D", data, "-l", join(root, "pg.log"), "-o",
    `-p ${port} -h 127.0.0.1 -c unix_socket_directories=''`, "-w", "start"]);
  running = true;
  admin = new Client({ connectionString: base + "postgres" });
  await admin.connect();
});

after(async () => {
  await admin?.end();
  if (running) command(server, ["-D", data, "-m", "fast", "-w", "stop"]);
  rmSync(root, { recursive: true, force: true });
});

async function database(t, name) {
  await admin.query('CREATE DATABASE "' + name + '"');
  const url = base + name;
  const client = new Client({ connectionString: url });
  await client.connect();
  t.after(() => client.end());
  const env = { ...process.env, NODE_PATH: resolve("node_modules"), DATABASE_URL: url, DIRECT_URL: url, NODE_ENV: "test" };
  return {
    query: async (sql) => (await client.query(sql)).rows,
    deploy: (cwd = process.cwd()) =>
      command(process.execPath, [prisma, "migrate", "deploy"], { cwd, env }),
    seed: (overrides = {}) => command(process.execPath, [
      seed, "--transpile-only", "--compiler-options", '{"module":"CommonJS","moduleResolution":"node"}',
      "prisma/seed.ts",
    ], { env: { ...env, ALLOW_DEMO_SEED: "yes", ...overrides } }),
  };
}

// Recreate the real Prisma migration ledger instead of fabricating checksums.
function history(includeAugust) {
  const dir = mkdtempSync(join(root, includeAugust ? "august-" : "may-"));
  cpSync("prisma.config.ts", join(dir, "prisma.config.ts"));
  cpSync("prisma/schema.prisma", join(dir, "prisma/schema.prisma"));
  for (const name of readdirSync("prisma/migrations")) {
    if (name === "migration_lock.toml" || name.startsWith("202605") ||
        (includeAugust && name.startsWith("20260828022310"))) {
      cpSync(join("prisma/migrations", name), join(dir, "prisma/migrations", name),
        { recursive: true });
    }
  }
  return dir;
}

const owner = `INSERT INTO "User"(id,name,email,"updatedAt")
  VALUES ('u','Seller','owner@example.test',now())`;

test("fresh install, guarded seed, rollback and repeat refusal", async (t) => {
  const db = await database(t, "propfinder_test");
  db.deploy();
  for (const overrides of [
    { NODE_ENV: "production" }, { ALLOW_DEMO_SEED: "" },
    { DIRECT_URL: base + "postgres" },
    { DIRECT_URL: "postgresql://example.invalid/propfinder_test" },
    { DIRECT_URL: base + "propfinder_test?host=example.invalid" },
  ]) assert.throws(() => db.seed(overrides), /Demo seed disabled|Use a local/);

  await db.query('ALTER TABLE "Lead" ADD CONSTRAINT simulate_failure CHECK (false)');
  assert.throws(() => db.seed(), /simulate_failure|constraint/i);
  assert.equal((await db.query('SELECT * FROM "User"')).length, 0);
  await db.query('ALTER TABLE "Lead" DROP CONSTRAINT simulate_failure');
  db.seed();
  const snapshot = () => db.query('SELECT * FROM "Property" ORDER BY id');
  const initial = await snapshot();
  assert.equal(initial.length, 4);
  assert.throws(() => db.seed(), /populated database/);
  assert.deepEqual(await snapshot(), initial);
});

test("May upgrade preserves detail fields, quarantined rows, leads and saves", async (t) => {
  const db = await database(t, "legacy");
  db.deploy(history(false));
  await db.query(owner);
  await db.query(`INSERT INTO "Property"
    (id,title,description,price,type,"listingFor",bhk,baths,area,city,locality,"sellerId","updatedAt")
    SELECT id,id,'Original',123,kind::"PropertyType",'SALE',2,baths,area,'Delhi','Park','u',now()
    FROM (VALUES ('flat','FLAT',900,1),('old','FLAT',900,NULL),('plot','PLOT',600,NULL),
      ('villa','VILLA',1200,3),('shop','COMMERCIAL',500,NULL),('unknown','PLOT',NULL,NULL))
      AS rows(id,kind,area,baths)`);
  await db.query(`UPDATE "Property" SET floor=0, "totalFloors"=7, furnished='SEMI',
    facing='North', age=0 WHERE id='flat'`);
  await db.query(`INSERT INTO "SavedProperty"(id,"propertyId","userId") SELECT id,id,'u' FROM "Property"`);
  await db.query(`INSERT INTO "Lead"(id,"propertyId",name,phone,email,message)
    SELECT id,id,'Buyer','1234567890','buyer@example.test','hello' FROM "Property"`);
  // A typed copy without dependencies on the enum that August will drop.
  await db.query(`CREATE TEMP TABLE restore_check AS
    SELECT p.*, p.type::text AS legacy_type FROM "Property" p WITH NO DATA`);
  await db.query('ALTER TABLE restore_check DROP COLUMN type');
  await db.query('ALTER TABLE restore_check RENAME COLUMN legacy_type TO type');
  const original = await db.query('SELECT to_jsonb(p) original FROM "Property" p ORDER BY id');
  const records = (table) => db.query('SELECT * FROM "' + table + '" ORDER BY id');
  const leads = await records("Lead");
  const saves = await records("SavedProperty");
  db.deploy();
  assert.deepEqual(await db.query("SELECT original FROM propfinder_legacy.listings ORDER BY id"), original);
  await db.query(`INSERT INTO restore_check SELECT (jsonb_populate_record(NULL::restore_check, original)).*
    FROM propfinder_legacy.listings`);
  assert.deepEqual(await db.query("SELECT to_jsonb(r) original FROM restore_check r ORDER BY id"), original);
  assert.deepEqual(await db.query('SELECT id FROM "Property" ORDER BY id'),
    [{ id: "flat" }, { id: "old" }, { id: "plot" }]);
  assert.deepEqual(await db.query(`SELECT bedrooms,bathrooms,"builtUpArea","areaUnit",
    floor,"totalFloors",furnished,facing,age FROM "FlatDetails" WHERE "propertyId"='flat'`),
    [{ bedrooms: 2, bathrooms: 1, builtUpArea: 900, areaUnit: "SQ_FT",
       floor: 0, totalFloors: 7, furnished: "SEMI", facing: "North", age: 0 }]);
  assert.deepEqual(await db.query(`SELECT bedrooms,bathrooms,"builtUpArea" FROM "FlatDetails"
    WHERE "propertyId"='old'`), [{ bedrooms: 2, bathrooms: 0, builtUpArea: 900 }]);
  assert.deepEqual(await db.query('SELECT area,"areaUnit","plotType" FROM "PlotDetails"'),
    [{ area: 600, areaUnit: "SQ_FT", plotType: "UNSPECIFIED" }]);
  assert.deepEqual(await db.query('SELECT * FROM "Lead" UNION ALL SELECT * FROM propfinder_legacy.leads ORDER BY id'), leads);
  assert.deepEqual(await db.query('SELECT * FROM "SavedProperty" UNION ALL SELECT * FROM propfinder_legacy.saves ORDER BY id'), saves);
  await db.query('UPDATE "Property" SET views=1');
  db.deploy();
  assert.equal((await records("FlatDetails")).length, 2);
});

test("previously deployed August migration leaves modern rows intact", async (t) => {
  const db = await database(t, "modern");
  db.deploy(history(true));
  await db.query(owner);
  await db.query(`INSERT INTO "Property"
    (id,title,description,price,type,"listingFor",city,locality,"sellerId","updatedAt")
    VALUES ('a','Test','Modern',123,'FLAT','SALE','Delhi','Park','u',now())`);
  await db.query(`INSERT INTO "FlatDetails"(id,"propertyId",bedrooms,bathrooms)
    VALUES ('d','a',3,2)`);
  const snapshot = () => db.query('SELECT * FROM "FlatDetails"');
  const original = await snapshot();
  db.deploy();
  assert.deepEqual(await snapshot(), original);
});

test("an unexpected dependency rolls back capture and the migration gap blocks writes", async (t) => {
  const db = await database(t, "interrupted");
  db.deploy(history(false));
  await db.query(owner);
  await db.query(`INSERT INTO "Property"
    (id,title,description,price,type,"listingFor",city,locality,"sellerId","updatedAt")
    VALUES ('v','Example','Villa',900,'VILLA','SALE','Delhi','Park','u',now())`);
  await db.query('CREATE TABLE extra (id text REFERENCES "Property"(id) ON DELETE CASCADE)');
  const capture = readFileSync(
    "prisma/migrations/20260828022309_preserve_legacy_properties/migration.sql", "utf8",
  );
  await assert.rejects(db.query(capture), /Unknown property dependencies/);
  await db.query("ROLLBACK");
  assert.deepEqual(await db.query('SELECT type FROM "Property"'), [{ type: "VILLA" }]);
  await db.query("DROP TABLE extra");
  await db.query(capture);
  await assert.rejects(db.query('UPDATE "Property" SET views=1'), /upgrade in progress/);
  assert.deepEqual(await db.query("SELECT id FROM propfinder_legacy.listings"), [{ id: "v" }]);
});
