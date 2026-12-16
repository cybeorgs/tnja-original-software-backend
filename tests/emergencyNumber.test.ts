import test from "node:test";
import assert from "node:assert/strict";
import { coachRegistrationSchema, memberRegistrationSchema } from "../src/validators/registrationSchema.js";

const id = "3f0c1b5e-6a55-4c0e-9d0b-0d7b0f3f5a11";
const person = {
  districtId: id, talukId: id, pincode: "641001", fullName: "Test Person", fatherName: "Test Father", gender: "MALE", dob: "1990-01-01",
  bloodGroup: "B+", mobileNumber: "9876543210", email: "test@example.com", aadhaarNumber: "123456789012",
};
const forms = {
  coach: { schema: coachRegistrationSchema, data: { ...person, age: 36, historyInJudo: "x", historyInOtherMartial: "x", presentGradeInJudo: "x" } },
  member: { schema: memberRegistrationSchema, data: { ...person, addressLine1: "12 West Street", city: "Salem", addressPincode: "636001" } },
};

for (const [name, { schema, data }] of Object.entries(forms)) {
  test(`${name}: emergency number is kept, must be valid, and must differ from their own`, () => {
    const result = (emergencyMobileNumber?: string) => schema.safeParse({ ...data, emergencyMobileNumber });
    assert.equal(result("9000000001").data?.emergencyMobileNumber, "9000000001");
    assert.equal(result("12345").success, false);
    assert.equal(result(person.mobileNumber).success, false);
    // A page that predates the field sends nothing
    assert.equal(result(undefined).success, true);
  });
}

for (const [name, { schema, data }] of Object.entries(forms)) {
  test(`${name}: representing needs its district or unit, and is optional for older pages`, () => {
    const ok = (extra: object) => schema.safeParse({ ...data, ...extra }).success;
    assert.equal(ok({ representing: "DISTRICT", representingDistrictId: id, representingUnit: "" }), true);
    assert.equal(ok({ representing: "DISTRICT", representingDistrictId: "" }), false);
    assert.equal(ok({ representing: "UNIT", representingUnit: "Police", representingDistrictId: "" }), true);
    assert.equal(ok({ representing: "UNIT", representingUnit: " " }), false);
    assert.equal(ok({}), true);
  });
}

test("member: a short Aadhaar address line is accepted", () => {
  assert.equal(memberRegistrationSchema.safeParse({ ...forms.member.data, addressLine1: "12/3" }).success, true);
});
