import test from "node:test";
import assert from "node:assert/strict";
import { membershipEnd } from "../src/modules/payments/permanentId.service.js";

const inIndia = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Kolkata" });

test("an ID is valid until the coming 31 March, India time", () => {
  assert.equal(inIndia(membershipEnd(new Date("2026-12-18T06:00:00Z"))), "31/03/2027, 23:59:59");
  assert.equal(inIndia(membershipEnd(new Date("2027-02-10T06:00:00Z"))), "31/03/2027, 23:59:59");
  assert.equal(inIndia(membershipEnd(new Date("2027-03-31T17:00:00Z"))), "31/03/2027, 23:59:59");
  // 1 April has already begun in India at 19:00 UTC on 31 March
  assert.equal(inIndia(membershipEnd(new Date("2027-03-31T19:00:00Z"))), "31/03/2028, 23:59:59");
  assert.equal(inIndia(membershipEnd(new Date("2027-04-01T06:00:00Z"))), "31/03/2028, 23:59:59");
});
