/**
 * Deletes everything that was registered while testing, so the site starts fresh. Cannot be undone: back up first.
 *   node dist/scripts/resetTestData.js                          only shows what would be deleted
 *   node dist/scripts/resetTestData.js --delete <database name> deletes it
 * If payments were captured it stops, unless --include-payments is added as well.
 */
import { Prisma } from "@prisma/client";
import prisma from "../database/prisma.js";

const DELETED = [
  "Student", "CoachReferee", "Member", "Club", "AffiliationRequest", "ApplicationLog", "AadhaarOTP", "PermanentIdCounter",
  "Event", "EventRegistration",
  "Tournament", "TournamentRegistration", "TournamentRegistrationMessage", "TournamentDraw", "TournamentMat", "TournamentMessage",
  "PointEntry", "MonthlyRecord", "VolunteerShift",
  "Grievance", "GrievanceMessage",
  "RegistrationPayment", "PaymentLedger", "RazorpayWebhookEvent",
];
const KEPT = ["District", "Taluk", "GlobalSettings", "PointSettings", "PointRule", "BlockedAadhaar"];

const args = process.argv.slice(2);
const deleteAt = args.indexOf("--delete");

/** Table names come only from the fixed lists above, never from input. */
const countRows = async (table: string) => {
  const rows = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM ${Prisma.raw(`"${table}"`)}`;
  return rows[0]?.n ?? 0;
};
const show = async (title: string, tables: string[]) => {
  console.log(`\n${title}`);
  for (const table of tables) console.log(`  ${table.padEnd(32)} ${await countRows(table)}`);
};

async function main() {
  const unlisted = Prisma.dmmf.datamodel.models.map((m) => m.name).filter((name) => !DELETED.includes(name) && !KEPT.includes(name));
  if (unlisted.length) throw new Error(`Decide in resetTestData.ts whether to keep these tables: ${unlisted.join(", ")}`);

  const [db] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
  const name = db?.name ?? "";
  console.log(`Database: ${name}`);
  await show("To be deleted:", DELETED);
  await show("Kept:", KEPT);

  const captured =
    (await prisma.paymentLedger.count({ where: { status: "CAPTURED" } })) + (await prisma.registrationPayment.count({ where: { status: "CAPTURED" } }));
  console.log(`\nCaptured payments: ${captured}`);

  if (deleteAt === -1) return console.log(`\nNothing was changed. To delete, back up first and then add: --delete ${name}`);
  if (!name || args[deleteAt + 1] !== name) throw new Error(`Nothing was deleted. Write the database name after --delete: ${name}`);
  if (captured && !args.includes("--include-payments")) {
    throw new Error("Nothing was deleted: people have paid. If those were only test payments, add --include-payments.");
  }

  // One statement, so either all of it happens or none. Without CASCADE it fails rather than empty a table not listed here.
  await prisma.$executeRaw`TRUNCATE TABLE ${Prisma.raw(DELETED.map((table) => `"${table}"`).join(", "))}`;
  await show("Deleted. Rows left:", DELETED);
  await show("Kept:", KEPT);
}

try {
  await main();
} catch (error) {
  console.error(`\n${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
await prisma.$disconnect();
process.exit();
