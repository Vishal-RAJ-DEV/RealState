const { test } = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true, compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});
const { serverError, rateLimited } = require("../src/lib/api-errors");
const { leadSchema } = require("../src/lib/validations");
const { v2: cloudinary } = require("cloudinary");
const { uploadImage, destroyImage } = require("../src/lib/cloudinary");

test("server errors correlate safe structured logs with the response", async t => {
  const logger = t.mock.method(console, "error", () => {});
  const response = serverError("inquiry.create", "Please retry");
  const body = await response.json();
  assert.equal(response.status, 500);
  assert.equal(response.headers.get("x-request-id"), body.requestId);
  assert.deepEqual(JSON.parse(logger.mock.calls[0].arguments[0]),
    { level: "error", event: "inquiry.create", status: 500, requestId: body.requestId });
});

test("429 responses include retry guidance", () => {
  const response = rateLimited();
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "900");
});

test("inquiry limits apply to API data and only accepted fields are persisted", () => {
  const contact = { name: "Buyer", phone: "9876543210", email: "buyer@example.test" };
  assert.deepEqual(leadSchema.parse({ ...contact, status: "CLOSED", buyerId: "ignored" }), contact);
  assert.ok(leadSchema.safeParse({ ...contact, message: "x".repeat(2000) }).success);
  assert.ok(!leadSchema.safeParse({ ...contact, message: "x".repeat(2001) }).success);
});

test("Cloudinary upload validates provider identity and deletion tolerates retries", async t => {
  const upload = t.mock.method(cloudinary.uploader, "upload", async () => ({
    public_id: "propfinder/properties/sample", secure_url: "https://example.test/photo",
  }));
  await uploadImage("data", "sample");
  assert.equal(upload.mock.calls[0].arguments[1].overwrite, false);
  await assert.rejects(uploadImage("data", "different"));
  let result = "not found";
  t.mock.method(cloudinary.uploader, "destroy", async () => ({ result }));
  await destroyImage("propfinder/properties/sample");
  result = "failed";
  await assert.rejects(destroyImage("propfinder/properties/sample"));
});
