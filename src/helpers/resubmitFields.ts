import { Prisma } from "@prisma/client";

/**
 * What an applicant may change when they resubmit an application sent back to them.
 *
 * Only the model's own plain fields are kept (never relations), and never the ones below:
 * system fields, fields only an admin sets (office role, assigned district), fields filled in by a
 * verification step (Aadhaar number, verified mobile and email) and the registration-only extras.
 * Values are converted to the field's type, and an empty box clears an optional field.
 */
const NEVER_CHANGED = new Set([
  "id", "tempId", "permanentId", "password", "status", "rejectionRemark", "approvedBy", "approvedAt",
  "mustChangePassword", "resetPasswordToken", "resetPasswordExpires", "isPaid", "validUntil",
  "createdAt", "updatedAt", "wins", "losses", "draws",
  "role", "officeRole", "assignedDistrictId",
  "isImported", "credentialsSentAt", "profileCompletedAt", "aadhaarVerifiedAt",
  "aadhaarNumber", "mobileNumber", "email",
  "extraDetails", "addressDetails",
]);

export type ApplicantModel = "Student" | "CoachReferee" | "Member" | "Club";

type Field = { name: string; kind: string; type: string; isRequired: boolean };

const fieldsOf = (model: ApplicantModel): Field[] =>
  (Prisma.dmmf.datamodel.models.find((m) => m.name === model)?.fields ?? []) as unknown as Field[];

export function cleanResubmitUpdates(model: ApplicantModel, body: unknown): Record<string, unknown> {
  const input = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};

  for (const f of fieldsOf(model)) {
    if (f.kind === "object" || NEVER_CHANGED.has(f.name) || !(f.name in input)) continue;
    const v = input[f.name];
    const blank = v === null || v === undefined || (typeof v === "string" && v.trim() === "");

    if (blank) {
      // An empty box clears an optional field; a required one keeps what it had.
      if (!f.isRequired) out[f.name] = null;
      continue;
    }

    switch (f.type) {
      case "Int": {
        const n = parseInt(String(v), 10);
        if (!isNaN(n)) out[f.name] = n;
        break;
      }
      case "Float": {
        const n = parseFloat(String(v));
        if (!isNaN(n)) out[f.name] = n;
        break;
      }
      case "Boolean":
        out[f.name] = v === true || v === "true";
        break;
      case "DateTime": {
        const d = new Date(String(v));
        if (!isNaN(d.getTime())) out[f.name] = d;
        break;
      }
      case "String":
        out[f.name] = typeof v === "string" ? v.trim() : String(v);
        break;
      case "Json":
        break; // never set from this form
      default:
        // Enums (e.g. gender): passed as text; Prisma rejects a value that isn't one of them.
        if (typeof v === "string") out[f.name] = v.trim();
    }
  }
  return out;
}

/** A clear message for a Prisma error caused by what the applicant sent, or null for anything else. */
export function resubmitErrorMessage(error: unknown): string | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2003") return "A district, club or coach you chose no longer exists. Please choose it again.";
    if (error.code === "P2002") return "Some of these details are already used by another account.";
  }
  if (error instanceof Prisma.PrismaClientValidationError) return "Some details are not in the right format. Please check them and try again.";
  return null;
}
