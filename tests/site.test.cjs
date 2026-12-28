const { test } = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true,
  compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});
const { getPage, pages } = require("../src/lib/site-pages");
const { searchQuery } = require("../src/lib/search-url");
const slugs = ["about", "careers", "press", "blog", "guides", "help", "terms", "privacy", "cookies"];

test("each footer destination has unique metadata", () => {
  assert.deepEqual(Object.keys(pages).sort(), [...slugs].sort());
  for (const key of ["title", "summary"]) {
    const values = slugs.map(slug => getPage(slug)[key].trim());
    assert.ok(values.every(Boolean));
    assert.equal(new Set(values).size, slugs.length);
  }
});

test("unknown and inherited keys cannot resolve to pages", () => {
  for (const slug of ["", "unknown", "__proto__", "constructor", "toString"]) {
    assert.equal(getPage(slug), undefined);
  }
});

const routes = new Set([...slugs, "account/forgot", "profile", "inquiries", "dashboard", "search", "post", "saved"]);
for (const slug of slugs) {
  test(`/${slug} provides labelled links to known internal routes`, () => {
    const sections = getPage(slug).sections;
    assert.ok(sections.length);
    for (const [heading, body, label, href] of sections) {
      assert.ok(heading.trim() && body.trim() && label.trim());
      const target = new URL(href, "https://example.org");
      assert.equal(target.origin, "https://example.org");
      assert.ok(routes.has(target.pathname.slice(1)), href);
      assert.notEqual(target.pathname, "/" + slug);
      if (target.pathname === "/search") {
        const query = new URLSearchParams(searchQuery(target.searchParams));
        const type = target.searchParams.get("propertyType");
        if (type) assert.equal(query.get("type"), type);
        if (target.searchParams.get("type") === "PG") assert.equal(query.get("type"), "PG_ROOM");
      }
    }
  });
}
