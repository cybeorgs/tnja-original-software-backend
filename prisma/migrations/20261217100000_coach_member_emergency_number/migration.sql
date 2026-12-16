-- Emergency contact number for coaches and administrative members, as players already have
ALTER TABLE "CoachReferee" ADD COLUMN "emergencyMobileNumber" TEXT;
ALTER TABLE "Member" ADD COLUMN "emergencyMobileNumber" TEXT;
