import test from "node:test";
import assert from "node:assert/strict";
import { studentExtrasSchema, coachExtrasSchema, memberExtrasSchema, withoutBlanks } from "../src/validators/registrationExtras.js";

test("everything is optional, and unknown keys are dropped", () => {
  assert.deepEqual(studentExtrasSchema.parse({}), {});
  assert.deepEqual(studentExtrasSchema.parse({ allergies: "Dust", isPaid: true }), { allergies: "Dust" });
});

test("withoutBlanks keeps only what was filled in", () => {
  const parsed = studentExtrasSchema.parse({
    yearsOfPractice: "", rootCoachMobile: "", guardianConsent: false,
    achievements: { STATE: { year: "2025", event: "", position: "Gold" }, DISTRICT: { year: "", event: "", position: "" } },
    documents: [],
  });
  assert.deepEqual(withoutBlanks(parsed), { guardianConsent: false, achievements: { STATE: [{ year: "2025", position: "Gold" }] } });
  assert.equal(withoutBlanks({ a: "", b: { c: "" } }), undefined);
});

test("a player can have several achievements at one level", () => {
  const parsed = studentExtrasSchema.parse({
    achievements: { DISTRICT: [{ year: "2024", event: "Open", position: "Gold" }, { year: "", event: "", position: "" }, { year: "2025", event: "Cup", position: "Silver" }] },
  });
  assert.deepEqual(withoutBlanks(parsed), {
    achievements: { DISTRICT: [{ year: "2024", event: "Open", position: "Gold" }, { year: "2025", event: "Cup", position: "Silver" }] },
  });
  assert.equal(studentExtrasSchema.safeParse({ achievements: { STATE: Array(21).fill({ year: "2025" }) } }).success, false);
});

test("only links to our own uploads are accepted as documents", () => {
  const ok = (url: string) => coachExtrasSchema.safeParse({ documents: [{ type: "NOC", url }] }).success;
  assert.equal(ok("https://tnja.example/uploads/file-123-456.pdf"), true);
  assert.equal(ok("javascript:alert(1)"), false);
  assert.equal(ok("https://evil.example/login"), false);
  assert.equal(ok("https://tnja.example/uploads/../secret"), false);
});

test("a wrong phone number is refused, a blank one is fine", () => {
  assert.equal(studentExtrasSchema.safeParse({ rootCoachMobile: "12345" }).success, false);
  assert.equal(studentExtrasSchema.safeParse({ rootCoachMobile: "9876543210" }).success, true);
  assert.equal(studentExtrasSchema.safeParse({ rootCoachMobile: "" }).success, true);
});

test("an administrative member gives judo details only when they are a judoka", () => {
  const judo = { historyInJudo: "State gold", presentGradeInJudo: "1st Dan", certificationLevel: "Level 1" };
  assert.deepEqual(memberExtrasSchema.parse({ judoka: "No", ...judo }), { judoka: "No" });
  assert.deepEqual(memberExtrasSchema.parse({ judoka: "Yes", ...judo }), { judoka: "Yes", ...judo });
  assert.equal(memberExtrasSchema.safeParse({ judoka: "Yes", historyInJudo: "State gold" }).success, false);
  assert.equal(memberExtrasSchema.safeParse(judo).success, false);
});
