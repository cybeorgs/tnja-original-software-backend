// Permanent ID format: {district code}-JUDO{year}-{series letter}-{001-999}.
import { test } from "node:test";
import assert from "node:assert/strict";
import { districtCodeOf, formatPermanentId, permanentIdPrefix } from "../src/modules/payments/permanentId.service.ts";

test("numbers run A-001 … A-999, then roll over to B-001", () => {
  assert.equal(formatPermanentId("CBE-JUDO26", 1), "CBE-JUDO26-A-001");
  assert.equal(formatPermanentId("CBE-JUDO26", 999), "CBE-JUDO26-A-999");
  assert.equal(formatPermanentId("CBE-JUDO26", 1000), "CBE-JUDO26-B-001");
  assert.equal(formatPermanentId("CBE-JUDO26", 26 * 999), "CBE-JUDO26-Z-999");
});

test("the range ends after series Z", () => {
  assert.throws(() => formatPermanentId("CBE-JUDO26", 26 * 999 + 1), /exhausted/);
});

test("the prefix carries the year in India, not UTC", () => {
  const cbe = { code: "CBE", name: "Coimbatore" };
  assert.equal(permanentIdPrefix(cbe, new Date("2026-12-31T18:00:00Z")), "CBE-JUDO26");
  assert.equal(permanentIdPrefix(cbe, new Date("2026-12-31T19:00:00Z")), "CBE-JUDO27");
});

test("district code falls back to the name, then to the state code", () => {
  assert.equal(districtCodeOf({ code: "CBE", name: "Coimbatore" }), "CBE");
  assert.equal(districtCodeOf({ code: null, name: "The Nilgiris" }), "THE");
  assert.equal(districtCodeOf(null), "TNJA");
});
