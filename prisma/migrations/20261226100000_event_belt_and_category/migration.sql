-- Belt eligibility and player age groups for events (both optional: empty means open to all).
ALTER TABLE "Event" ADD COLUMN "beltEligibility" TEXT,
ADD COLUMN "category" TEXT;
