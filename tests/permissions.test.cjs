const { test } = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});
const { can } = require("../src/lib/permissions");
const { registerSchema, profileSchema } = require("../src/lib/account");

test("only verified admins have the explicit overview permission", () => {
  for (const user of [null, undefined, {}, { role: "USER", verified: true },
    { role: "ADMIN", verified: false }, { role: "ADMIN", verified: "true" },
    { role: "unknown", verified: true }, { role: "constructor", verified: true }]) {
    assert.equal(can(user, "overview:read"), false);
  }
  const admin = { role: "ADMIN", verified: true };
  assert.equal(can(admin, "overview:read"), true);
  assert.equal(can(admin, "users:write"), false);
});

test("signup and profile reject privilege fields", () => {
  const contact = { name: "Example", phone: "9876543210" };
  for (const extra of [{ role: "ADMIN" }, { verified: true }, { sessionVersion: 0 }]) {
    assert.equal(profileSchema.safeParse({ ...contact, ...extra }).success, false);
    assert.equal(registerSchema.safeParse({
      ...contact, email: "sample@example.test", password: "example-password", ...extra,
    }).success, false);
  }
});
