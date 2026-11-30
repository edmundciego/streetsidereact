const { test } = require("node:test");
const assert = require("node:assert/strict");

test("Offers preserves the current food module on direct visits", async () => {
  const { getOffersTarget } = await import(
    "../src/components/header/offersNavigation.mjs"
  );
  assert.equal(
    getOffersTarget("food", null, undefined),
    "/home/offers?module=food"
  );
  assert.equal(
    getOffersTarget("fresh & local", null, "food"),
    "/home/offers?module=fresh%20%26%20local"
  );
  assert.equal(
    getOffersTarget(undefined, { slug: "market" }, "food"),
    "/home/offers?module=market"
  );
  assert.equal(
    getOffersTarget(undefined, null, undefined),
    "/home/offers?module=food"
  );
});

test("Service opens its registered Available Now section", async () => {
  const { getOffersTarget } = await import(
    "../src/components/header/offersNavigation.mjs"
  );
  assert.equal(
    getOffersTarget("service", null, undefined),
    "/home/available-now?module=service"
  );
  assert.equal(
    getOffersTarget("services-near-me", { id: 3 }, "service"),
    "/home/available-now?module=services-near-me"
  );
  assert.equal(
    getOffersTarget(undefined, { id: 3 }, "service"),
    "/home/available-now?module=3"
  );
  assert.equal(
    getOffersTarget("food", { id: 3 }, "service"),
    "/home/offers?module=food"
  );
});
