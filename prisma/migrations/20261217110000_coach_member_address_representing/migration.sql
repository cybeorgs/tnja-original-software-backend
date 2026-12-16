-- Residential address and represented district / unit for coaches and administrative members, as players already have
ALTER TABLE "CoachReferee" ADD COLUMN "residentialAddress" TEXT,
  ADD COLUMN "representingDistrictId" TEXT,
  ADD COLUMN "representingUnit" TEXT;
ALTER TABLE "CoachReferee" ADD CONSTRAINT "CoachReferee_representingDistrictId_fkey" FOREIGN KEY ("representingDistrictId") REFERENCES "District"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Member" ADD COLUMN "residentialAddress" TEXT,
  ADD COLUMN "representingDistrictId" TEXT,
  ADD COLUMN "representingUnit" TEXT;
ALTER TABLE "Member" ADD CONSTRAINT "Member_representingDistrictId_fkey" FOREIGN KEY ("representingDistrictId") REFERENCES "District"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Member" ADD COLUMN "state" TEXT;
