-- Off = registration fees are on hold and the permanent ID is issued at approval.
ALTER TABLE "GlobalSettings" ADD COLUMN "registrationFeesEnabled" BOOLEAN NOT NULL DEFAULT false;
