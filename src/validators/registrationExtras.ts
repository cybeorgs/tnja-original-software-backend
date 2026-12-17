import { z } from "zod";

// Extra registration details, stored as JSON in extraDetails on Student, CoachReferee and Member.
// Everything here is optional, so a registration is never refused by a page that predates a field.
// The frontend's field list (components/features/registers/registrationExtras.ts) uses the same keys.

const text = (max = 200) => z.string().trim().max(max).optional();
const mobile = (label: string) => z.string().trim().regex(/^([6-9][0-9]{9})?$/, `Enter a valid 10-digit ${label}`).optional();

/** A small table: fixed rows, each with the same text columns. */
const table = (rows: string[], columns: string[]) =>
  z.object(Object.fromEntries(rows.map((row) => [row, z.object(Object.fromEntries(columns.map((c) => [c, text()]))).optional()]))).optional();

/** Like table, but each row holds a list of entries. A page that predates the lists sends one entry per row. */
const listTable = (rows: string[], columns: string[]) =>
  z.object(Object.fromEntries(rows.map((row) => [row, z.preprocess(
    (v) => (v && typeof v === "object" && !Array.isArray(v) ? [v] : v),
    z.array(z.object(Object.fromEntries(columns.map((c) => [c, text()])))).max(20, "You can add up to 20 achievements at each level").optional(),
  )]))).optional();

/** Files uploaded through POST /api/upload. Only our own upload links are accepted. */
const documents = z.array(z.object({
  type: z.string().trim().min(1).max(60),
  url: z.string().max(500).regex(/^https?:\/\/[^\s/]+\/uploads\/[\w.-]+$/, "Please upload the document again"),
})).max(20, "You can add up to 20 documents").optional();

export const studentExtrasSchema = z.object({
  yearsOfPractice: text(20),
  achievements: listTable(["DISTRICT", "STATE", "NATIONAL"], ["year", "event", "position"]),
  emergencyContactName: text(100),
  emergencyContactRelation: text(50),
  allergies: text(500),
  rootCoachMobile: mobile("root coach mobile number"),
  rootCoachEmail: text(),
  // Only for a club that isn't registered on TNJA; a registered club's details live on the club.
  clubName: text(),
  clubPresident: text(100),
  clubSecretary: text(100),
  clubEmail: text(),
  clubMobile: mobile("club contact number"),
  /** District of the permanent (Aadhaar) pincode, by name */
  nativeDistrict: text(100),
  documents,
  guardianName: text(100),
  guardianMobile: mobile("parent / guardian mobile number"),
  guardianConsent: z.boolean().optional(),
});

export const coachExtrasSchema = z.object({
  positionApplied: text(60),
  positionOther: text(60),
  preferredLocation: text(),
  availability: text(),
  certificationLevel: text(),
  certificationAuthority: text(),
  certificateNumber: text(),
  certificateDate: text(20),
  refereeLicence: text(),
  firstAidCertification: text(),
  otherCertificates: text(500),
  education: table(["SCHOOL", "UNDERGRADUATE", "POSTGRADUATE", "SPORTS", "OTHER"], ["course", "institution", "year", "score"]),
  coachingExperience: text(60),
  recentEmployer: text(),
  recentDesignation: text(),
  servicePeriod: text(),
  workArea: text(),
  ageGroups: z.array(z.string().trim().max(30)).max(10).optional(),
  playersTrained: text(20),
  campExperience: text(500),
  talentExperience: text(500),
  leavingReason: text(500),
  achievements: table(["DISTRICT", "STATE", "NATIONAL", "INTERNATIONAL"], ["year", "event", "position"]),
  references: table(["FIRST", "SECOND"], ["name", "organisation", "contact"]),
  languages: text(),
  computerSkills: text(),
  willingToTravel: text(10),
  otherInformation: text(1000),
  documents,
});

/** The judo details an administrative member gives when they are a judoka; the same ones as a coach. */
const memberJudoSchema = coachExtrasSchema
  .pick({
    certificationLevel: true, certificationAuthority: true, certificateNumber: true, certificateDate: true, refereeLicence: true,
    firstAidCertification: true, otherCertificates: true, coachingExperience: true, recentEmployer: true, recentDesignation: true,
    servicePeriod: true, workArea: true, ageGroups: true, playersTrained: true, campExperience: true, talentExperience: true,
    leavingReason: true, achievements: true, documents: true,
  })
  .extend({
    judoka: z.literal("Yes"),
    // On a coach these four are columns
    historyInJudo: z.string().trim().min(1, "Enter your highest achievement in judo").max(200),
    presentGradeInJudo: z.string().trim().min(1, "Enter your present grade in judo").max(200),
    historyInOtherMartial: text(),
    coachName: text(),
  });
export const memberExtrasSchema = z.discriminatedUnion("judoka", [memberJudoSchema, z.object({ judoka: z.literal("No") })]);

/** Drops blank values, so only what was filled in is stored. Returns undefined when nothing is left. */
export function withoutBlanks(value: unknown): any {
  if (Array.isArray(value)) {
    const items = value.map(withoutBlanks).filter((v) => v !== undefined);
    return items.length ? items : undefined;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value).map(([k, v]) => [k, withoutBlanks(v)] as const).filter(([, v]) => v !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return value === "" || value === null ? undefined : value;
}
