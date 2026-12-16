/**
 * People approved before registration fees were put on hold are still waiting to pay.
 *   node dist/scripts/issueHeldIds.js          only counts them, changes nothing
 *   node dist/scripts/issueHeldIds.js --send   issues their permanent IDs and emails them
 */
import prisma from "../database/prisma.js";
import { findHeldApplicants, registrationFeesOn, releaseHeldApplicant } from "../modules/payments/feeHold.service.js";

const send = process.argv.includes("--send");

if (await registrationFeesOn()) {
  console.log("Registration fees are switched on, so nothing was done.");
} else {
  const held = await findHeldApplicants();
  console.log(`${held.length} approved people are waiting for an ID.`);
  if (!send && held.length) console.log("Nothing was changed. Run again with --send to issue and email their IDs.");
  for (const { type, id } of send ? held : []) {
    try {
      console.log(type, (await releaseHeldApplicant(type, id)) ?? "activated (already had an ID)");
    } catch (error) {
      console.error(`${type} ${id} failed:`, error);
    }
  }
}
await prisma.$disconnect();
process.exit(0);
