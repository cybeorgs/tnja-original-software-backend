-- New permanent IDs are written CBE26A001 instead of CBE-JUDO26-A-001. The counters are renamed so numbering
-- carries on from the last ID issued; IDs already given out are not changed.
UPDATE "PermanentIdCounter" SET "prefix" = replace("prefix", '-JUDO', '') WHERE "prefix" ~ '-JUDO[0-9]{2}$';
