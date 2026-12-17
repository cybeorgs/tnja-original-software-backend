// Permanent ID format: {district code}{year}{series letter}{001-999}.
import { test } from "node:test";
import assert from "node:assert/strict";
import { districtCodeOf, formatPermanentId, oldFormatOf, permanentIdPrefix } from "../src/modules/payments/permanentId.service.ts";

test("numbers run A001 … A999, then roll over to B001", () => {
  assert.equal(formatPermanentId("CBE26", 1), "CBE26A001");
  assert.equal(formatPermanentId("CBE26", 999), "CBE26A999");
  assert.equal(formatPermanentId("CBE26", 1000), "CBE26B001");
  assert.equal(formatPermanentId("CBE26", 26 * 999), "CBE26Z999");
});

test("the range ends after series Z", () => {
  assert.throws(() => formatPermanentId("CBE26", 26 * 999 + 1), /exhausted/);
});

test("the prefix carries the year in India, not UTC", () => {
  const cbe = { code: "CBE", name: "Coimbatore" };
  assert.equal(permanentIdPrefix(cbe, new Date("2026-12-31T18:00:00Z")), "CBE26");
  assert.equal(permanentIdPrefix(cbe, new Date("2026-12-31T19:00:00Z")), "CBE27");
});

test("district code falls back to the name, then to the state code", () => {
  assert.equal(districtCodeOf({ code: "CBE", name: "Coimbatore" }), "CBE");
  assert.equal(districtCodeOf({ code: null, name: "The Nilgiris" }), "THE");
  assert.equal(districtCodeOf(null), "TNJA");
});

test("an ID maps to the way it was written before", () => {
  assert.equal(oldFormatOf("CBE26A001"), "CBE-JUDO26-A-001");
  assert.equal(oldFormatOf("TNJA26Z999"), "TNJA-JUDO26-Z-999");
  assert.equal(oldFormatOf("SOMETHING"), null);
});
