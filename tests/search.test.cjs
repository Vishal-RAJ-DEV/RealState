const { test } = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true,
  compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});
const { propertySearch } = require("../src/lib/property-search");
const { changeSearch, searchQuery } = require("../src/lib/search-url");
const parse = query => propertySearch(new URLSearchParams(query));
const fromPage = query => parse(searchQuery(new URLSearchParams(query)));

test("default page is 12 active listings in deterministic newest order", () => {
  const result = parse("");
  assert.equal(result.where.status, "ACTIVE");
  assert.equal(result.limit, 12);
  assert.equal(result.page, 1);
  assert.deepEqual(result.orderBy, [{ createdAt: "desc" }, { id: "asc" }]);
  assert.equal(parse("limit=80").limit, 48);
});

for (const query of [
  "limit=0", "page=-1", "page=2.5", "page=2147483647", "bhk=1x",
  "type=Villa", "sort=random", "minPrice=-1", "minPrice=400&maxPrice=399",
  "maxPrice=Infinity", "minPrice=200abc", "city=A&city=B", "typo=42",
]) {
  test("rejects " + query, () => assert.ok(parse(query).error));
}

test("free text is trimmed and LIKE wildcards are literal", () => {
  const { where } = parse("search=+50%25_off+");
  assert.deepEqual(where.OR[0].title, { contains: "50\\%\\_off", mode: "insensitive" });
  assert.equal(where.OR.length, 4);
});

test("URL encodes full range, including zero, and supports expensive properties", () => {
  const { where } = fromPage("minPrice=0&maxPrice=90000000.75");
  assert.deepEqual(where.price, { gte: 0, lte: 90000000.75 });
});

test("sale filters and sorting survive a URL round trip", () => {
  const result = fromPage("type=Buy&propertyType=FLAT&bhk=2&furnished=FULLY&sort=price-low&page=2");
  assert.equal(result.page, 2);
  assert.equal(result.where.listingFor, "SALE");
  assert.deepEqual(result.where.flatDetails, { bedrooms: 2, furnished: "FULLY" });
  assert.deepEqual(result.orderBy, [{ price: "asc" }, { id: "asc" }]);
});

test("PG and rental links select different inventory", () => {
  const { where } = fromPage("type=PG&genderPreference=ANY&sharingType=DOUBLE");
  assert.equal(where.type, "PG_ROOM");
  assert.equal(where.listingFor, "RENT");
  assert.deepEqual(where.pgDetails, { genderPreference: "ANY", sharingType: "DOUBLE" });
  assert.equal(fromPage("type=Rent").where.type, undefined);
});

test("changing intent clears stale subtype fields and resets pagination", () => {
  const current = new URLSearchParams("type=Buy&propertyType=PLOT&plotType=COMMERCIAL&city=Delhi&page=4");
  assert.deepEqual(fromPage(current).where.plotDetails, { plotType: "COMMERCIAL" });
  assert.equal(changeSearch(current, "type", "PG").toString(), "type=PG&city=Delhi");
  assert.equal(current.get("page"), "4");
});

test("page changes retain filters and sorting, sort changes reset page", () => {
  const initial = new URLSearchParams("search=park&sort=price-high");
  const next = changeSearch(initial, "page", "3");
  assert.equal(next.toString(), "search=park&sort=price-high&page=3");
  assert.equal(changeSearch(next, "sort", "oldest").toString(), "search=park&sort=oldest");
});
