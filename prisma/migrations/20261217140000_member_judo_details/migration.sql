-- Administrative members can give their judo details when they are judokas
ALTER TABLE "Member" ADD COLUMN "extraDetails" JSONB;
