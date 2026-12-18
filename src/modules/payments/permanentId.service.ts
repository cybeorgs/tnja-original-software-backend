import { Prisma, type RegistrationType } from "@prisma/client";
import { findApplicant, logApplicationAction, updateApplicantWhere, type Db } from "./applicant.js";


const SERIES_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const IDS_PER_SERIES = 999;
/** Most IDs one district can issue in a year (A001 … Z999). */
export const IDS_PER_YEAR = SERIES_LETTERS.length * IDS_PER_SERIES;

/** Prefix for an applicant without a district (only possible for legacy clubs). */
const STATE_CODE = "TNJA";

/** Table that holds each registration type; the name is interpolated into SQL, so it must stay a fixed literal. */
const TABLE: Record<RegistrationType, string> = {
  PLAYER: "Student",
  COACH: "CoachReferee",
  MEMBER: "Member",
  CLUB: "Club",
};

/** The n-th ID under a prefix: CBE26A001 … CBE26A999, then CBE26B001 … */
export function formatPermanentId(prefix: string, seq: number): string {
  const series = Math.floor((seq - 1) / IDS_PER_SERIES);
  if (series >= SERIES_LETTERS.length) {
    throw new Error(`Permanent ID range exhausted for ${prefix}.`);
  }
  const number = String(((seq - 1) % IDS_PER_SERIES) + 1).padStart(3, "0");
  return `${prefix}${SERIES_LETTERS[series]}${number}`;
}

/** Falls back to the first letters of the district name if an admin has not set a code. */
export function districtCodeOf(district: { code: string | null; name: string } | null): string {
  if (!district) return STATE_CODE;
  return district.code || district.name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
}

/** District code + the year of issue in India, e.g. CBE26. Numbering starts again at A001 each year. */
export function permanentIdPrefix(district: { code: string | null; name: string } | null, date = new Date()): string {
  const year = new Intl.DateTimeFormat("en-GB", { year: "2-digit", timeZone: "Asia/Kolkata" }).format(date);
  return `${districtCodeOf(district)}${year}`;
}

/** CBE26A001 as it was written until December 2026: CBE-JUDO26-A-001. Null for anything else. */
export const oldFormatOf = (permanentId: string): string | null => {
  const parts = permanentId.match(/^(.+)(\d{2})([A-Z])(\d{3})$/);
  return parts && `${parts[1]}-JUDO${parts[2]}-${parts[3]}-${parts[4]}`;
};

/**
 * Everyone logs in with this ID, so it must be free in all four tables (an Excel import can bring its own IDs).
 * The old way of writing the same number counts too: both give the same barcode on an ID card.
 */
async function isIdTaken(tx: Db, permanentId: string): Promise<boolean> {
  const where = { permanentId: { in: [permanentId, oldFormatOf(permanentId)].filter((id) => id !== null) } };
  return (await tx.student.count({ where })) + (await tx.coachReferee.count({ where })) + (await tx.member.count({ where })) + (await tx.club.count({ where })) > 0;
}

/**
 * Takes the next number in the applicant's district + year sequence. The
 * applicant row is locked first so concurrent issuers serialize, and the
 * counter only advances for an applicant who is actually eligible, which keeps
 * the sequence free of gaps.
 */
async function nextPermanentId(tx: Db, type: RegistrationType, applicantId: string): Promise<string | null> {
  const rows = await tx.$queryRaw<{ districtId: string | null; status: string; permanentId: string | null }[]>`
    SELECT "districtId", "status"::text AS "status", "permanentId" FROM ${Prisma.raw(`"${TABLE[type]}"`)} WHERE "id" = ${applicantId} FOR UPDATE`;
  const applicant = rows[0];
  if (!applicant || applicant.status !== "APPROVED" || applicant.permanentId) return null;

  const district = applicant.districtId
    ? await tx.district.findUnique({ where: { id: applicant.districtId }, select: { code: true, name: true } })
    : null;
  const prefix = permanentIdPrefix(district);

  for (;;) {
    const counter = await tx.permanentIdCounter.upsert({
      where: { prefix },
      create: { prefix, seq: 1 },
      update: { seq: { increment: 1 } },
    });
    const permanentId = formatPermanentId(prefix, counter.seq);
    if (!(await isIdTaken(tx, permanentId))) return permanentId;
  }
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Memberships run to the end of the financial year: the last moment of the coming 31 March, India time. */
export function membershipEnd(now = new Date()): Date {
  const today = new Date(now.getTime() + IST_OFFSET_MS); // its UTC fields are the date in India
  const year = today.getUTCMonth() <= 2 ? today.getUTCFullYear() : today.getUTCFullYear() + 1; // January to March: this year
  return new Date(Date.UTC(year, 3, 1) - IST_OFFSET_MS - 1);
}

/** An imported player whose import already gave them an ID: marks the membership active. */
export async function activateImportedPlayer(tx: Db, type: RegistrationType, id: string, reason: string) {
  const player = await findApplicant(tx, type, id);
  if (!player?.isImported || !player.permanentId || player.isPaid) return;
  const activated = await updateApplicantWhere(tx, type, { id, isPaid: false }, { isPaid: true, validUntil: membershipEnd() });
  if (activated) await logApplicationAction(tx, player, "MEMBERSHIP_ACTIVATED", `${player.permanentId} (${reason})`);
}

/**
 * Issues the applicant's permanent ID, at most once.
 *
 * The update only matches an APPROVED applicant that has no permanent ID yet, so
 * concurrent callers (Checkout verification racing a webhook, a double-clicked
 * approval) cannot issue two IDs: Postgres re-checks the WHERE clause after
 * acquiring the row lock, and the loser updates zero rows. The unique index on
 * permanentId is the final backstop.
 *
 * IDs are sequenced per district and year, with players, coaches, members and
 * clubs sharing one sequence: CBE26A001, CBE26A002 …
 *
 * Must run inside a transaction together with whatever made the applicant
 * eligible (approval or captured payment).
 *
 * @returns the new permanent ID, or null when it was not issued (already issued,
 *          or the applicant is not APPROVED).
 */
export async function issuePermanentId(
  tx: Db,
  type: RegistrationType,
  applicantId: string,
  reason: "PAYMENT_CAPTURED" | "BPL_EXEMPT" | "ADMIN_CREATED" | "FEE_ON_HOLD",
): Promise<string | null> {
  const permanentId = await nextPermanentId(tx, type, applicantId);
  if (!permanentId) return null;

  const updated = await updateApplicantWhere(
    tx,
    type,
    { id: applicantId, status: "APPROVED", permanentId: null },
    { permanentId, isPaid: true, mustChangePassword: true, validUntil: membershipEnd() },
  );
  if (updated === 0) return null;

  const applicant = await findApplicant(tx, type, applicantId);
  if (applicant) await logApplicationAction(tx, applicant, "PERMANENT_ID_ISSUED", `${permanentId} (${reason})`);
  return permanentId;
}
