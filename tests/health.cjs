// For the disposable CI server only. No credentials or mutation requests.
const assert = require("node:assert/strict");

async function run() {
  const expected = process.argv[2];
  assert.ok(["ready", "unavailable"].includes(expected));
  for (const path of ["live", "ready"]) {
    const response = await fetch("http://127.0.0.1:3317/api/health/" + path, {
      signal: AbortSignal.timeout(5000),
    });
    const status = path === "live" ? "ok" : expected;
    assert.equal(response.status, status === "unavailable" ? 503 : 200);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.deepEqual(await response.json(), { status });
    console.log("PASS", path, status);
  }
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
