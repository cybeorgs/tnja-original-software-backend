import { z } from "zod";
import { studentExtrasSchema, coachExtrasSchema, memberExtrasSchema } from "./registrationExtras.js";

const GenderEnum = z.enum(["MALE", "FEMALE", "OTHER"]);

const stringToNumber = z.string().transform((val) => {
  const parsed = parseInt(val, 10);
  return isNaN(parsed) ? 0 : parsed;
}).or(z.number());

// Optional here, so a page that predates the field still works; the forms require it.
const emergencyMobileNumber = z.string().regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit emergency mobile number").optional();

const checkEmergencyNumber = (data: { mobileNumber: string; emergencyMobileNumber?: string | undefined }, ctx: z.RefinementCtx) => {
  if (data.emergencyMobileNumber && data.emergencyMobileNumber === data.mobileNumber) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "The emergency number must be different from your own mobile number", path: ["emergencyMobileNumber"] });
  }
};

const checkRepresenting = (data: { representing?: "DISTRICT" | "UNIT" | undefined; representingDistrictId?: string | undefined; representingUnit?: string | undefined }, ctx: z.RefinementCtx) => {
  if (data.representing === "DISTRICT" && !z.string().uuid().safeParse(data.representingDistrictId).success) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Please select the district you represent", path: ["representingDistrictId"] });
  }
  if (data.representing === "UNIT" && (data.representingUnit ?? "").length < 2) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Please enter the unit you represent", path: ["representingUnit"] });
  }
};

/** Coaches and members: who they represent and where they live. Optional, so a page that predates the fields still works. */
const representingAndResidence = {
  representing: z.enum(["DISTRICT", "UNIT"]).optional(),
  representingDistrictId: z.string().optional().or(z.literal("")),
  representingUnit: z.string().trim().max(100).optional().or(z.literal("")),
  residentialAddress: z.string().trim().max(300).optional(),
};

export const studentRegistrationSchema = z.object({
  districtId: z.string().uuid("Invalid District selection"),
  talukId: z.string().uuid("Invalid Taluk selection"),
  pincode: z.string().length(6, "Pincode must be 6 digits"),
  fullName: z.string().min(3, "Full name is required"),
  fatherName: z.string().trim().max(100).optional().or(z.literal("")),
  gender: GenderEnum,
  dob: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }).transform((val) => new Date(val)),
  age: z.number().min(3, "Player must be at least 3 years old"),
  bloodGroup: z.string().min(1),
  mobileNumber: z.string().regex(/^[0-9]{10}$/, "Invalid mobile number"),
  alternateMobileNumber: z.string().optional(),
  /** A parent or guardian to call in an emergency */
  emergencyMobileNumber,
  email: z.string().email("Invalid email address"),
  aadhaarNumber: z.string().length(12, "Aadhaar must be 12 digits"),
  address: z.string().min(5),
  city: z.string().min(1),
  state: z.string().min(1),
  addressPincode: z.string().length(6),
  nationality: z.string().min(1),
  annualIncome: z.number(),
  isBPL: z.boolean(),
  /** Organization (club): optional */
  clubId: z.string().optional().or(z.literal("")),
  /** Current coach: a registered coach, required */
  coachId: z.string({ message: "Please select your current coach" }).uuid("Please select your current coach"),
  /** The coach who first trained the player, by name: required */
  rootCoach: z.string({ message: "Please enter your root coach's name" }).trim().min(2, "Please enter your root coach's name").max(100),
  /** Who the player plays for: a district or a unit */
  representing: z.enum(["DISTRICT", "UNIT"], { message: "Please choose whether you represent a district or a unit" }),
  representingDistrictId: z.string().optional().or(z.literal("")),
  representingUnit: z.string().trim().max(100).optional().or(z.literal("")),
  institutionType: z.enum(["SCHOOL", "COLLEGE", "DIPLOMA", "WORKING_PROFESSIONAL"]).optional().default("SCHOOL"),
  schoolName: z.string().min(1),
  grade: z.string().min(1),
  degreeDepartment: z.string().optional().or(z.literal("")),
  profilePhoto: z.string().optional().or(z.literal("")),
  bplProof: z.string().optional().or(z.literal("")),
  /** Present judo grade */
  belt: z.string().trim().max(40).optional(),
  /** Where the player lives, when it differs from the permanent address */
  residentialAddress: z.string().trim().max(300).optional(),
  extraDetails: studentExtrasSchema.optional(),
}).superRefine((data, ctx) => {
  if (data.isBPL && (!data.bplProof || data.bplProof === "")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "BPL proof image is required when BPL is selected",
      path: ["bplProof"],
    });
  }
  checkEmergencyNumber(data, ctx);
  checkRepresenting(data, ctx);
});

export const coachRegistrationSchema = z.object({
  districtId: z.string().uuid("Invalid District selection"),
  talukId: z.string().uuid("Invalid Taluk selection"),
  pincode: z.string().length(6),
  fullName: z.string().min(3),
  fatherName: z.string().min(3),
  gender: GenderEnum,
  dob: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }).transform((val) => new Date(val)),
  age: z.number().min(18),
  bloodGroup: z.string().min(1),
  mobileNumber: z.string().regex(/^[0-9]{10}$/),
  alternateMobileNumber: z.string().optional(),
  emergencyMobileNumber,
  email: z.string().email(),
  aadhaarNumber: z.string().length(12),
  historyInJudo: z.string().min(1),
  historyInOtherMartial: z.string().min(1),
  presentGradeInJudo: z.string().min(1),
  coachName: z.string().optional(),
  refereeName: z.string().optional(),
  deptName: z.string().optional().or(z.literal("")),
  contactPersonDept: z.string().optional().or(z.literal("")),
  addressDept: z.string().optional().or(z.literal("")),
  employmentType: z.string().optional().or(z.literal("")),
  companyName: z.string().optional().or(z.literal("")),
  designation: z.string().optional().or(z.literal("")),
  clubId: z.string().optional().or(z.literal("")),
  profilePhoto: z.string().optional().or(z.literal("")),
  // Permanent address: there are no columns for it on coaches, so it is stored with the extra details
  addressLine1: z.string().trim().max(200).optional(),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  addressPincode: z.string().trim().max(6).optional(),
  nationality: z.string().trim().max(60).optional(),
  extraDetails: coachExtrasSchema.optional(),
  ...representingAndResidence,
}).superRefine(checkEmergencyNumber).superRefine(checkRepresenting);

export const clubRegistrationSchema = z.object({
  districtId: z.string().uuid("Invalid District selection"),
  talukId: z.string().uuid("Invalid Taluk selection"),
  clubName: z.string().min(1),
  mobileNumber: z.string().regex(/^[0-9]{10}$/),
  email: z.string().email(),
  pincode: z.string().length(6),
  address1: z.string().min(1),
  address2: z.string().optional(),
  president: z.string().min(1),
  secretary: z.string().min(1),
  coach: z.string().min(1),
  noOfStudents: stringToNumber,
  maleStudents: stringToNumber,
  femaleStudents: stringToNumber,
  age6to11Male: stringToNumber,
  age6to11Female: stringToNumber,
  age12to18Male: stringToNumber,
  age12to18Female: stringToNumber,
  age16AboveMale: stringToNumber,
  age16AboveFemale: stringToNumber,
  profilePhoto: z.string().optional().or(z.literal("")),
});

export const memberRegistrationSchema = z.object({
  districtId: z.string().uuid("Invalid District selection"),
  talukId: z.string().uuid("Invalid Taluk selection"),
  pincode: z.string().length(6, "Pincode must be 6 digits"),
  fullName: z.string().min(3, "Full name is required"),
  fatherName: z.string().min(3, "Father's name is required"),
  gender: GenderEnum,
  dob: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "Invalid date format",
  }).transform((val) => new Date(val)),
  bloodGroup: z.string().min(1),
  mobileNumber: z.string().regex(/^[0-9]{10}$/, "Invalid mobile number"),
  alternateMobileNumber: z.string().optional(),
  emergencyMobileNumber,
  email: z.string().email("Invalid email address"),
  aadhaarNumber: z.string().length(12, "Aadhaar must be 12 digits"),
  addressLine1: z.string().trim().min(1, "Address is required"),
  addressLine2: z.string().optional(),
  city: z.string().min(1),
  addressPincode: z.string().length(6),
  profilePhoto: z.string().optional().or(z.literal("")),
  employmentType: z.string().optional().or(z.literal("")),
  companyName: z.string().optional().or(z.literal("")),
  designation: z.string().optional().or(z.literal("")),
  workLocation: z.string().optional().or(z.literal("")),
  state: z.string().trim().max(100).optional(),
  extraDetails: memberExtrasSchema.optional(),
  ...representingAndResidence,
}).superRefine(checkEmergencyNumber).superRefine(checkRepresenting);
