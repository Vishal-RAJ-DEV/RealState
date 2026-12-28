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

const { listingJson, listingUrl, siteOrigin } = require("../src/lib/seo");
const example = {
  id: "sample/id", status: "ACTIVE", title: "</script><p>Flat",
  description: "Near the park", price: 14500, listingType: "Rent",
  images: ["/images/prop_1.jpg", "https://res.cloudinary.com/cloud/photo.jpg"],
  owner: { phone: "private" }, postedDate: "2026-12-01",
};

test("listing schema encodes identifiers and escapes embedded markup", () => {
  const raw = listingJson(example);
  assert.ok(!raw.includes("<"));
  assert.ok(!raw.includes("private"));
  const listing = JSON.parse(raw);
  assert.equal(listing.name, example.title);
  assert.equal(listing.url, siteOrigin + "/property/sample%2Fid");
  assert.equal(listing.offers.url, listingUrl(example.id));
  assert.deepEqual(listing.image, [siteOrigin + example.images[0], example.images[1]]);
});

test("only active listings advertise offers and monthly units only apply to rent", () => {
  for (const status of ["SOLD", "RENTED"]) assert.equal(listingJson({ ...example, status }), null);
  const rent = JSON.parse(listingJson(example)).offers.priceSpecification;
  assert.equal(rent.priceCurrency, "INR");
  assert.equal(rent.price, example.price);
  assert.equal(rent.unitText, "month");
  const sale = JSON.parse(listingJson({ ...example, listingType: "Sale" })).offers;
  assert.equal(sale.priceSpecification.unitText, undefined);
  assert.ok(sale.businessFunction.endsWith("#Sell"));
});
