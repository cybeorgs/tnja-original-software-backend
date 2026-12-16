-- Attendance at events: when the person was marked as present
ALTER TABLE "EventRegistration" ADD COLUMN "checkedInAt" TIMESTAMP(3);
