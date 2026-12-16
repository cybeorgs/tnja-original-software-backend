-- Extra registration details (judo experience, emergency contact, coaching qualifications, supporting documents).
ALTER TABLE "Student" ADD COLUMN "extraDetails" JSONB;
ALTER TABLE "CoachReferee" ADD COLUMN "extraDetails" JSONB;
