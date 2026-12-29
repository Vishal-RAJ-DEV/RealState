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
  const fields = 'id, "propertyId", "buyerId", name, phone, email, message, "createdAt"';
  assert.deepEqual(await db.query(`SELECT ${fields} FROM "Lead"
    UNION ALL SELECT ${fields} FROM propfinder_legacy.leads ORDER BY id`), leads);
  assert.deepEqual(await db.query(`SELECT id FROM "Lead" WHERE status <> 'NEW' OR "readAt" IS NOT NULL`), []);
  assert.deepEqual(await db.query('SELECT id FROM "User" WHERE "sessionVersion" <> 0'), []);
  assert.deepEqual(await db.query(`SELECT id FROM "User" WHERE role <> 'USER'`), []);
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

test("one-time account links, password changes and shared rate limits", async t => {
  const instance = await database(t, "account_actions");
  instance.deploy();
  const env = { ...process.env };
  const fetch = global.fetch;
  process.env.DATABASE_URL = base + "account_actions";
  process.env.NEXTAUTH_URL = "http://localhost:3000";
  process.env.RESEND_API_KEY = "test-only";
  process.env.EMAIL_FROM = "app@example.test";
  const mail = [];
  global.fetch = async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    mail.push(JSON.parse(init.body));
    return new Response("{}", { status: 200 });
  };
  require("ts-node").register({
    transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
  });
  const { db } = require("../src/lib/prisma");
  t.after(async () => {
    global.fetch = fetch;
    for (const key of ["DATABASE_URL", "NEXTAUTH_URL", "RESEND_API_KEY", "EMAIL_FROM"]) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    await db.$disconnect();
  });
  const { allow } = require("../src/lib/limits");
  const { sendLink, redeem, changePassword } = require("../src/lib/account-actions");
  const user = await db.user.create({ data: { name: "Demo", email: "demo@example.test" } });
  async function link(purpose) {
    assert.equal(await sendLink(user, purpose), true);
    const { to, text } = mail.at(-1);
    assert.deepEqual(to, [user.email]);
    assert.ok(text.includes("http://localhost:3000/account/" + purpose + "#"));
    const secret = text.match(/#([a-f0-9]{64})/)[1];
    assert.equal(await db.verificationToken.count({ where: { token: secret } }), 0);
    return secret;
  }
  const verify = await link("verify");
  assert.equal(await redeem(verify, "new password"), false);
  assert.equal(await redeem(verify), true);
  assert.equal(await redeem(verify), false);
  const expired = await link("reset");
  await db.verificationToken.updateMany({ data: { expires: new Date(0) } });
  assert.equal(await redeem(expired, "new password"), false);
  const one = await link("reset");
  const two = await link("reset");
  assert.equal(await redeem(one), false);
  const outcomes = await Promise.all([one, two].map(token => redeem(token, "new password")));
  assert.equal(outcomes.filter(Boolean).length, 1);
  const stale = await link("reset");
  assert.equal(await changePassword(user.id, "wrong password", "next password"), false);
  assert.equal(await changePassword(user.id, "new password", "next password"), true);
  assert.equal(await redeem(stale, "old password"), false);
  const current = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.ok(current.emailVerified);
  assert.equal(current.sessionVersion, 2);
  const attempts = await Promise.all(Array.from({ length: 8 }, () => allow("reset", user.email, 3)));
  assert.equal(attempts.filter(Boolean).length, 3);
  assert.equal(await allow("reset", user.email.toUpperCase(), 3), false);
  assert.equal(await allow("login", user.email, 3), true);
  await db.authLimit.updateMany({ data: { expires: new Date(0) } });
  assert.equal(await allow("reset", user.email, 3), true);
});

test("Google password setup binds a single-use link to a verified account", async t => {
  const instance = await database(t, "password_setup");
  instance.deploy();
  const env = { ...process.env };
  const originalFetch = global.fetch;
  process.env.DATABASE_URL = base + "password_setup";
  process.env.NEXTAUTH_URL = "http://localhost:3000";
  process.env.RESEND_API_KEY = "test-only";
  process.env.EMAIL_FROM = "app@example.test";
  const messages = [];
  let deliveryStatus = 200;
  global.fetch = async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    messages.push(JSON.parse(init.body));
    return new Response("{}", { status: deliveryStatus });
  };
  require("ts-node").register({
    transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
  });
  // Each database fixture needs its own Prisma client, including when run alone.
  for (const name of ["prisma", "account-store", "account-actions"]) {
    delete require.cache[require.resolve("../src/lib/" + name)];
  }
  delete global.prisma;
  const { db } = require("../src/lib/prisma");
  t.after(async () => {
    global.fetch = originalFetch;
    for (const key of ["DATABASE_URL", "NEXTAUTH_URL", "RESEND_API_KEY", "EMAIL_FROM"]) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
    await db.$disconnect();
    delete global.prisma;
  });
  const { requestSetup, finishSetup, redeem, sendLink } = require("../src/lib/account-actions");
  const { googleAccount } = require("../src/lib/account-store");
  const email = "linked@example.test";
  const id = await googleAccount("fixture-subject", email, "Original Name");
  const user = { id, email };
  const other = await db.user.create({ data: { name: "Other", email: "other@example.test", emailVerified: new Date() } });
  const where = { id };
  const next = "test fixture password";
  const latest = () => messages.at(-1).text.match(/#([a-f0-9]{64})/)[1];
  async function request() {
    assert.equal(await requestSetup(user), "sent");
    const mail = messages.at(-1);
    assert.deepEqual(mail.to, [email]);
    assert.ok(mail.text.includes("/account/setup#"));
    assert.ok(mail.text.includes("15 minutes"));
    return latest();
  }
  await t.test("unlinked or unverified addresses cannot request setup", async () => {
    assert.equal(await requestSetup(other), "ineligible");
    await db.user.update({ where, data: { emailVerified: null } });
    assert.equal(await requestSetup(user), "ineligible");
    assert.equal(messages.length, 0);
    await db.user.update({ where, data: { emailVerified: new Date() } });
  });
  await t.test("rejected email leaves no usable token", async () => {
    deliveryStatus = 403;
    assert.equal(await requestSetup(user), "unavailable");
    assert.equal(await db.verificationToken.count(), 0);
    deliveryStatus = 200;
  });
  await t.test("links cannot cross accounts or purposes", async () => {
    const secret = await request();
    assert.equal(await finishSetup(other, secret, next), false);
    assert.equal(await finishSetup({ ...user, email: other.email }, secret, next), false);
    assert.equal(await redeem(secret), false);
    assert.equal(await redeem(secret, next), false);
    await sendLink(user, "verify");
    assert.equal(await finishSetup(user, latest(), next), false);
    await db.verificationToken.updateMany({ data: { expires: new Date(0) } });
    assert.equal(await finishSetup(user, secret, next), false);
  });
  await t.test("eligibility is checked again when a link is redeemed", async () => {
    const secret = await request();
    await db.user.update({ where, data: { emailVerified: null } });
    assert.equal(await finishSetup(user, secret, next), false);
    await db.user.update({ where, data: { emailVerified: new Date() } });
  });
  await t.test("only one password is saved and Google retains the original identity", async () => {
    const links = [await request(), await request()];
    const outcomes = await Promise.all(links.map(secret => finishSetup(user, secret, next)));
    assert.equal(outcomes.filter(Boolean).length, 1);
    assert.equal(await finishSetup(user, links[0], "another password"), false);
    assert.equal(await requestSetup(user), "ineligible");
    assert.equal(await googleAccount("fixture-subject", email), id);
    const current = await db.user.findUniqueOrThrow({ where });
    assert.ok(await require("bcryptjs").compare(next, current.password));
    assert.equal(current.sessionVersion, 1);
    assert.equal(current.name, "Original Name");
    assert.equal(await db.user.count(), 2);
    assert.equal(await db.verificationToken.count({ where: { identifier: { startsWith: "setup:" } } }), 0);
  });
});

test("managed photos survive listing edits and cleanup races", async t => {
  const instance = await database(t, "photo_lifecycle");
  instance.deploy();
  require("ts-node").register({
    transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
  });
  const { PrismaClient } = require("@prisma/client");
  const { PrismaPg } = require("@prisma/adapter-pg");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: base + "photo_lifecycle" }) });
  t.after(() => db.$disconnect());
  const { registerPhoto, changePhotos, cleanPhotos, UnavailablePhoto } = require("../src/lib/photos");
  const listing = await db.property.create({ data: {
    seller: { create: { name: "Photo Owner", email: "photo-owner@example.test" } },
    title: "Test listing", description: "Photo fixture", type: "FLAT", listingFor: "SALE",
    city: "Noida", locality: "Park", price: 100000, images: ["/images/prop_1.jpg"],
    flatDetails: { create: { bedrooms: 2, bathrooms: 1 } },
  } });
  const owner = listing.sellerId;
  const cloud = "isolated-test";
  const upload = name => Promise.resolve("https://res.cloudinary.com/isolated-test/image/upload/propfinder/properties/" + name + ".jpg");
  const url = await registerPhoto(db, owner, cloud, upload);
  const expire = () => db.photoUpload.updateMany({ data: { checkAt: new Date(0) } });
  const attach = (user, photos) => db.$transaction(async tx => {
    await changePhotos(tx, user, [], photos);
    await tx.property.update({ where: { id: listing.id }, data: { images: photos } });
  });
  await t.test("fresh photos have a grace period and other sellers cannot attach them", async () => {
    assert.equal((await cleanPhotos(db, cloud)).candidates, 0);
    await assert.rejects(attach("other", [url]), UnavailablePhoto);
    await assert.rejects(attach(owner, [url + "?copy"]), UnavailablePhoto);
    assert.deepEqual((await db.property.findUnique({ where: { id: listing.id } })).images, listing.images);
  });
  await t.test("attached assets and untracked legacy images stay protected", async () => {
    await attach(owner, [url, url]);
    await expire();
    assert.equal((await cleanPhotos(db, cloud)).candidates, 0);
    await db.$transaction(async tx => {
      await changePhotos(tx, owner, [url], listing.images);
      await tx.property.update({ where: { id: listing.id }, data: { images: listing.images } });
    });
    assert.equal((await cleanPhotos(db, cloud)).candidates, 0);
  });
  await t.test("preview cannot delete and only sees its configured cloud", async () => {
    await expire();
    assert.equal((await cleanPhotos(db, "other-cloud")).candidates, 0);
    assert.deepEqual(await cleanPhotos(db, cloud), { candidates: 1, removed: 0, failed: 0 });
    assert.equal(await db.photoUpload.count(), 1);
  });
  await t.test("a failed deletion is retried later and blocks reattachment", async () => {
    const failure = await cleanPhotos(db, cloud, async () => { throw new Error("provider offline"); });
    assert.equal(failure.failed, 1);
    assert.equal((await cleanPhotos(db, cloud)).candidates, 0);
    await assert.rejects(attach(owner, [url]), UnavailablePhoto);
    await expire();
    const calls = [];
    const destroy = async id => { calls.push(id); };
    const reports = await Promise.all([cleanPhotos(db, cloud, destroy), cleanPhotos(db, cloud, destroy)]);
    assert.equal(reports[0].removed + reports[1].removed, 1);
    assert.equal(calls.length, 1);
    assert.ok(url.endsWith(calls[0] + ".jpg"));
    assert.equal(await db.photoUpload.count(), 0);
    await assert.rejects(attach(owner, [url]), UnavailablePhoto);
  });
  await t.test("interrupted uploads can be reclaimed without a client-supplied ID", async () => {
    await assert.rejects(registerPhoto(db, owner, cloud, async () => { throw new Error("interrupted"); }));
    await expire();
    assert.equal((await cleanPhotos(db, cloud, async () => {})).removed, 1);
  });
  await t.test("migration installs the listing and inbox indexes", async () => {
    const names = (await instance.query("SELECT indexname FROM pg_indexes WHERE schemaname='public'")).map(row => row.indexname);
    for (const index of ["Property_status_listingFor_createdAt_id_idx", "Property_images_idx",
      "Lead_buyerId_createdAt_id_idx", "Lead_propertyId_createdAt_idx", "SavedProperty_propertyId_idx"]) {
      assert.ok(names.includes(index), index);
    }
  });
});

test("Phase 7D upgrade preserves users and invalidates sessions only on role transitions", async t => {
  const db = await database(t, "admin_upgrade");
  const dir = join(root, "before_roles");
  cpSync("prisma.config.ts", join(dir, "prisma.config.ts"));
  cpSync("prisma", join(dir, "prisma"), {
    recursive: true,
    filter: path => !path.endsWith("20261229000100_admin_roles"),
  });
  db.deploy(dir);
  await db.query(owner);
  await db.query(`UPDATE "User" SET "sessionVersion" = 3, "emailVerified" = now()`);
  db.deploy();
  async function verify(role, version) {
    assert.deepEqual(await db.query('SELECT id, role, "sessionVersion" FROM "User"'),
      [{ id: "u", role, sessionVersion: version }]);
  }
  await verify("USER", 3);
  await db.query(`UPDATE "User" SET role = 'ADMIN'`);
  await verify("ADMIN", 4);
  await db.query(`UPDATE "User" SET role = 'ADMIN', name = 'Updated'`);
  await verify("ADMIN", 4);
  await db.query(`UPDATE "User" SET role = 'USER'`);
  await verify("USER", 5);
});
