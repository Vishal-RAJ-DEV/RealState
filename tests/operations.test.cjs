const { test } = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});
const { createReadiness } = require("../src/lib/readiness");
const { onRequestError } = require("../src/instrumentation");
const { checkProduction } = require("../scripts/production-config.mjs");

const config = {
  AUTH_SECRET: "a".repeat(48),
  NEXTAUTH_URL: "https://home.example.org",
  DATABASE_URL: "postgres://db.example.org/app",
  DIRECT_URL: "postgresql://migrate.example.org/app",
};

test("configuration accepts existing Auth.js aliases and reports disabled features", () => {
  const { AUTH_SECRET, NEXTAUTH_URL, ...rest } = config;
  const result = checkProduction({ ...rest, NEXTAUTH_SECRET: AUTH_SECRET, AUTH_URL: NEXTAUTH_URL });
  assert.deepEqual(result.errors, []);
  assert.equal(result.warnings.length, 3);
  const complete = checkProduction({
    ...config, NEXT_PUBLIC_SITE_URL: config.NEXTAUTH_URL + "/",
    GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret",
    EMAIL_FROM: "App <mail@example.org>", RESEND_API_KEY: "key",
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: "cloud", CLOUDINARY_API_KEY: "key", CLOUDINARY_API_SECRET: "secret",
  });
  assert.deepEqual(complete, { errors: [], warnings: [] });
});

test("configuration rejects mistakes without echoing secrets", () => {
  for (const overrides of [
    { AUTH_SECRET: "private" }, { NEXTAUTH_SECRET: "private" }, { ALLOW_DEMO_SEED: "yes" },
    { DATABASE_URL: "private" }, { DIRECT_URL: "https://private.invalid" },
    { NEXTAUTH_URL: "http://private.invalid" }, { NEXTAUTH_URL: "https://localhost" },
    { NEXTAUTH_URL: "https://private@site.test" }, { NEXTAUTH_URL: "https://site.test/path" },
    { AUTH_URL: "https://different.test" }, { NEXT_PUBLIC_SITE_URL: "https://different.test" },
    { GOOGLE_CLIENT_ID: "private" }, { RESEND_API_KEY: "private" }, { CLOUDINARY_API_KEY: "private" },
  ]) {
    const { errors } = checkProduction({ ...config, ...overrides });
    assert.ok(errors.length, Object.keys(overrides)[0]);
    assert.doesNotMatch(JSON.stringify(errors), /private/);
  }
});

test("test-domain mail sender emits a launch warning", () => {
  const result = checkProduction({ ...config, EMAIL_FROM: "App <onboarding@resend.dev>", RESEND_API_KEY: "key" });
  assert.ok(result.warnings.some(warning => warning.includes("test domain")));
});

test("Next error telemetry omits raw request, exception and unsafe digests", t => {
  const log = t.mock.method(console, "error", () => {});
  for (const digest of ["123456", "private", undefined]) {
    onRequestError({ message: "private", digest }, { path: "/?token=private" }, { routeType: "render" });
  }
  const events = log.mock.calls.map(call => JSON.parse(call.arguments[0]));
  assert.doesNotMatch(JSON.stringify(events), /private/);
  assert.equal(events[0].digest, "123456");
  assert.equal(events[0].event, "next.render");
  assert.equal(events[1].digest, undefined);
});

test("readiness shares concurrent probes and briefly reuses the result", async () => {
  let calls = 0;
  const ready = createReadiness(async () => { calls++; });
  assert.ok((await Promise.all(Array.from({ length: 20 }, ready))).every(Boolean));
  assert.equal(await ready(), true);
  assert.equal(calls, 1);
});

test("readiness logs transitions once and recovers after a failed check", async t => {
  const failure = t.mock.method(console, "error", () => {});
  const recovery = t.mock.method(console, "info", () => {});
  let healthy = false;
  const ready = createReadiness(async () => {
    if (!healthy) throw new Error("private");
  }, 100, 0);
  assert.equal(await ready(), false);
  assert.equal(await ready(), false);
  healthy = true;
  assert.equal(await ready(), true);
  assert.equal(await ready(), true);
  assert.equal(failure.mock.callCount(), 1);
  assert.doesNotMatch(failure.mock.calls[0].arguments[0], /private/);
  assert.equal(recovery.mock.callCount(), 1);
});

test("a stalled database returns unavailable without queuing duplicate work", async t => {
  t.mock.method(console, "error", () => {});
  let calls = 0;
  const ready = createReadiness(() => { calls++; return new Promise(() => {}); }, 10, 0);
  assert.equal(await ready(), false);
  assert.equal(await ready(), false);
  assert.equal(calls, 1);
});
