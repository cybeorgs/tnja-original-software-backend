import type { RegistrationType } from "@prisma/client";
import prisma from "../../database/prisma.js";
import { sendApprovalEmail } from "../../config/mailer.js";
import { MAIL_ROLE_LABEL, findApplicant, type Applicant, type Db } from "./applicant.js";
import { activateImportedPlayer, issuePermanentId } from "./permanentId.service.js";

/**
 * Registration fees can be put on hold (Configuration → Registration Fees). While they are,
 * nobody is asked to pay and the permanent ID is issued at approval.
 */
export async function registrationFeesOn(db: Db = prisma): Promise<boolean> {
  const settings = await db.globalSettings.findUnique({ where: { id: "GLOBAL" }, select: { registrationFeesEnabled: true } });
  return settings?.registrationFeesEnabled ?? false;
}

/**
 * Gives an approved applicant their permanent ID without a payment. An imported player who already
 * has an ID just becomes active.
 * @returns the new ID, or null when no new ID was needed.
 */
export async function activateWithoutFee(tx: Db, type: RegistrationType, id: string): Promise<string | null> {
  const permanentId = await issuePermanentId(tx, type, id, "FEE_ON_HOLD");
  if (!permanentId) await activateImportedPlayer(tx, type, id, "registration fee on hold");
  return permanentId;
}

/** Emails the new ID. The ID is already saved, so a failed email is only logged. */
export async function sendIdIssuedEmail(applicant: Applicant, permanentId: string, password = "Use your existing password") {
  try {
    await sendApprovalEmail({
      toEmail: applicant.email,
      toName: applicant.displayName,
      tempId: applicant.tempId,
      permanentId,
      password,
      role: MAIL_ROLE_LABEL[applicant.type],
    });
  } catch (mailErr) {
    console.error("[Mailer] Failed to send ID issued email:", mailErr);
  }
}

/** Approved people still waiting to pay: self-registered without an ID, and imported players who finished their profile. */
export async function findHeldApplicants(): Promise<{ type: RegistrationType; id: string }[]> {
  const waiting = { where: { status: "APPROVED" as const, permanentId: null }, select: { id: true }, orderBy: { createdAt: "asc" as const } };
  const [players, coaches, members, clubs] = await Promise.all([
    prisma.student.findMany({
      where: {
        status: "APPROVED",
        OR: [
          { isImported: false, permanentId: null },
          { isImported: true, isPaid: false, profileCompletedAt: { not: null } },
        ],
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.coachReferee.findMany(waiting),
    prisma.member.findMany(waiting),
    prisma.club.findMany(waiting),
  ]);
  const as = (type: RegistrationType, rows: { id: string }[]) => rows.map(({ id }) => ({ type, id }));
  return [...as("PLAYER", players), ...as("COACH", coaches), ...as("MEMBER", members), ...as("CLUB", clubs)];
}

/** Activates one person from findHeldApplicants and emails them if they got a new ID. */
export async function releaseHeldApplicant(type: RegistrationType, id: string): Promise<string | null> {
  const permanentId = await prisma.$transaction((tx) => activateWithoutFee(tx, type, id));
  const applicant = permanentId ? await findApplicant(prisma, type, id) : null;
  if (applicant && permanentId) await sendIdIssuedEmail(applicant, permanentId);
  return permanentId;
}
