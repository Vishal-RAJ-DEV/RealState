const { test } = require("node:test");
const assert = require("node:assert/strict");
require("ts-node").register({
  transpileOnly: true,
  compilerOptions: { module: "CommonJS", moduleResolution: "Node" },
});
const { propertySchema, parsePropertyPatch, leadSchema } = require("../src/lib/validations");
const { toSquareFeet, formatAmount } = require("../src/lib/listing-values");
const { mapPropertyToFrontend } = require("../src/lib/property-mapper");

const common = {
  title: "Test listing", description: "A quiet location", price: 900000,
  city: "Delhi", locality: "Park", images: ["/images/prop_1.jpg"],
};
const flat = {
  ...common, type: "FLAT", listingFor: "SALE",
  details: { bedrooms: 2, bathrooms: 1, builtUpArea: 800, totalFloors: 5, floor: 0,
    parking: true, roomSize: { width: 12, length: 10 } },
};
const plot = {
  ...common, type: "PLOT", listingFor: "SALE",
  details: { plotType: "RESIDENTIAL", area: 200, areaUnit: "SQ_YARD", boundaryWall: true },
};
const pg = {
  ...common, type: "PG_ROOM", listingFor: "RENT",
  details: { sharingType: "DOUBLE", genderPreference: "ANY", monthlyRent: 8500,
    totalBeds: 3, availableBeds: 2, securityDeposit: 0, foodAvailable: true },
};
function stored(listing) {
  const relation = { FLAT: "flatDetails", PLOT: "plotDetails", PG_ROOM: "pgDetails" };
  return {
    ...listing, id: "listing", createdAt: new Date(), seller: { id: "owner", createdAt: new Date() },
    _count: { leads: 0 }, [relation[listing.type]]: { id: "details", propertyId: "listing", ...listing.details },
  };
}
const patch = (listing, data) => parsePropertyPatch(data, stored(listing));
const reject = (listing, data) => assert.throws(() => patch(listing, data), { name: "ZodError" });

for (const listing of [flat, plot, pg]) {
  test(listing.type + " has a valid creation fixture and strict detail keys", () => {
    assert.ok(propertySchema.safeParse(listing).success);
    const invalid = { ...listing, details: { ...listing.details, propertyId: "other" } };
    assert.equal(propertySchema.safeParse(invalid).success, false);
    reject(listing, { details: { propertyId: "other" } });
    reject(listing, { sellerId: "other" });
    reject(listing, {});
    reject(listing, { details: null });
  });
}
test("flat edits preserve zero values, optional JSON and omitted fields", () => {
  const { details, common } = patch(flat, { address: " ", details: { bedrooms: 3 } });
  assert.deepEqual(details, { ...flat.details, bedrooms: 3 });
  assert.deepEqual(common, { address: null });
  assert.equal(patch(flat, { details: { carpetArea: null } }).details.carpetArea, null);
});
test("flat floor rules apply on both create and partial updates", () => {
  reject(flat, { details: { bedrooms: -1 } });
  reject(flat, { details: { floor: 6 } });
  reject(flat, { details: { bathrooms: 0 } });
  assert.equal(propertySchema.safeParse({ ...flat, details: { ...flat.details, floor: 6 } }).success, false);
  const legacy = { ...flat, details: { ...flat.details, bathrooms: 0 } };
  assert.equal(patch(legacy, { title: "Valid title" }).details.bathrooms, 0);
});
test("plots preserve flags and do not silently reclassify unknown legacy zoning", () => {
  assert.equal(patch(plot, { details: { area: 50 } }).details.boundaryWall, true);
  const legacy = { ...plot, details: { ...plot.details, plotType: "UNSPECIFIED" } };
  assert.equal(propertySchema.safeParse(legacy).success, false);
  assert.equal(patch(legacy, { price: 10000 }).details.plotType, "UNSPECIFIED");
  reject(plot, { details: { areaUnit: "unknown" } });
  reject(plot, { details: { bedrooms: 2 } });
});
test("PG rent is authoritative for creation, mapping and either edit entry point", () => {
  assert.equal(propertySchema.parse(pg).price, 8500);
  assert.equal(propertySchema.parse({ ...pg, price: undefined }).price, 8500);
  assert.equal(mapPropertyToFrontend(stored(pg)).price, 8500);
  assert.equal(patch(pg, { price: 9000 }).details.monthlyRent, 9000);
  const edit = patch(pg, { details: { monthlyRent: 9700 } });
  assert.equal(edit.common.price, 9700);
  assert.equal(edit.details.securityDeposit, 0);
  assert.equal(edit.details.foodAvailable, true);
  reject(pg, { price: 5000, details: { monthlyRent: 6000 } });
});
test("bed capacity checked in both directions", () => {
  reject(pg, { details: { totalBeds: 1 } });
  reject(pg, { details: { availableBeds: 4 } });
  assert.equal(patch(pg, { details: { availableBeds: 0 } }).details.availableBeds, 0);
});
test("only applicable status transitions and immutable listing types", () => {
  reject(flat, { status: "RENTED" });
  reject(pg, { status: "SOLD" });
  reject(plot, { type: "PG_ROOM" });
  reject(flat, { listingFor: "RENT" });
  assert.equal(patch(flat, { status: "SOLD" }).common.status, "SOLD");
  assert.equal(patch(pg, { status: "RENTED" }).common.status, "RENTED");
});
test("creation and edits reject invalid common fields and invalid photo sets", () => {
  for (const change of [{ price: 0 }, { title: "      " }, { city: " " }, { images: [] },
    { images: Array(9).fill(common.images[0]) }, { images: ["https://example.test/file"] },
    { latitude: 91 }, { longitude: -181 }]) {
    assert.equal(propertySchema.safeParse({ ...flat, ...change }).success, false);
    reject(flat, change);
  }
});
test("all supported units and legacy square feet convert consistently", () => {
  for (const [unit, feet] of [[undefined, 1], ["SQ_FT", 1], ["SQ_YARD", 9],
    ["SQ_METER", 10.763910417], ["ACRE", 43560], ["HECTARE", 107639.104167]]) {
    assert.ok(Math.abs(toSquareFeet(1, unit) - feet) < 0.00001);
  }
  const mapped = mapPropertyToFrontend(stored(plot));
  assert.equal(mapped.sqft, 1800);
  assert.equal(mapped.pricePerSqft, 500);
  assert.equal(mapped.details.area, 200);
  assert.equal(mapped.address, "");
  assert.equal(toSquareFeet(9, "unknown"), 0);
  assert.equal(formatAmount(123456.25), "₹1,23,456.25");
});
test("inquiries accept formatted numbers and reject text", () => {
  const buyer = { name: "Buyer", email: "buyer@example.test" };
  assert.ok(leadSchema.safeParse({ ...buyer, phone: "+91 98765 43210" }).success);
  assert.equal(leadSchema.safeParse({ ...buyer, phone: "abcdefghij" }).success, false);
});
