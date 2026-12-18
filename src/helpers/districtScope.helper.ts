// Which district's officers look after a person. People belong to the district they represent; when they
// name none (it is their home district, or they represent a unit), to the district they live in.
// Clubs have no representing district, so they belong to their own district.

/** Prisma filter for the people a district's officers look after. Put it under AND when the query has its own OR. */
export const inDistrict = (districtId: string) => ({
  OR: [{ representingDistrictId: districtId }, { representingDistrictId: null, districtId }],
});

/** The district whose officers look after this person or club. */
export const districtOf = (p: { districtId: string | null; representingDistrictId?: string | null }) =>
  p.representingDistrictId ?? p.districtId;
