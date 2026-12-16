import type { Request, Response } from "express";
import prisma from "../../database/prisma.js";

interface CardRow { label: string; value: string }

const roleTitle = (role: string) => role.replace(/_/g, " ");
// Dates of birth are stored as midnight UTC of the day.
const day = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }) : "");
const joinAddress = (parts: unknown[], pincode: unknown) => {
  const line = parts.map((p) => String(p ?? "").trim()).filter(Boolean).join(", ");
  return [line, String(pincode ?? "").trim()].filter(Boolean).join(" - ");
};

const base = {
  permanentId: true, status: true, profilePhoto: true, validUntil: true, mobileNumber: true, district: { select: { name: true } },
} as const;
const person = { ...base, fullName: true, fatherName: true, dob: true, bloodGroup: true, alternateMobileNumber: true } as const;

const personRows = (
  p: { fatherName: string | null; dob: Date | null; bloodGroup: string | null },
  representing: string | undefined,
  contact: CardRow
): CardRow[] => [
  { label: "Representing", value: representing ?? "" },
  { label: "Father's Name", value: p.fatherName ?? "" },
  { label: "Date of Birth", value: day(p.dob) },
  { label: "Blood Group", value: p.bloodGroup ?? "" },
  contact,
];

/** What is printed on the logged-in user's ID card, or null for an account without one (Super Admin). */
async function loadCard(userId: string, role: string, accountType: string | undefined) {
  if (role === "SUPER_ADMIN") return null;

  if (role === "PLAYER") {
    const p = await prisma.student.findUnique({
      where: { id: userId },
      select: {
        ...person, address: true, city: true, state: true, addressPincode: true, emergencyMobileNumber: true,
        representingUnit: true, representingDistrict: { select: { name: true } },
      },
    });
    return p && {
      ...p, name: p.fullName, title: "PLAYER",
      rows: personRows(p, p.representingUnit || p.representingDistrict?.name || p.district.name, {
        label: "Emergency No.", value: p.emergencyMobileNumber || p.alternateMobileNumber || "",
      }),
      address: joinAddress([p.address, p.city, p.state], p.addressPincode),
    };
  }

  // A coach also holding an office keeps their coach record; the title follows the view they are in.
  if (role === "COACH" || accountType === "COACH") {
    const c = await prisma.coachReferee.findUnique({ where: { id: userId }, select: { ...person, extraDetails: true } });
    const extra = (c?.extraDetails ?? {}) as Record<string, unknown>;
    return c && {
      ...c, name: c.fullName, title: roleTitle(role),
      rows: personRows(c, c.district.name, { label: "Alternate No.", value: c.alternateMobileNumber ?? "" }),
      address: joinAddress([extra.addressLine1, extra.addressLine2, extra.city, extra.state], extra.addressPincode),
    };
  }

  if (role === "CLUB") {
    const c = await prisma.club.findUnique({
      where: { id: userId },
      select: { ...base, name: true, president: true, secretary: true, coach: true, address1: true, address2: true, pincode: true },
    });
    return c && {
      ...c, title: "CLUB",
      rows: [
        { label: "District", value: c.district?.name ?? "" },
        { label: "President", value: c.president },
        { label: "Secretary", value: c.secretary },
        { label: "Coach", value: c.coach },
        { label: "Contact No.", value: c.mobileNumber },
      ],
      address: joinAddress([c.address1, c.address2], c.pincode),
    };
  }

  const m = await prisma.member.findUnique({
    where: { id: userId },
    select: {
      ...person, addressLine1: true, addressLine2: true, city: true, addressPincode: true, assignedDistrict: { select: { name: true } },
    },
  });
  return m && {
    ...m, name: m.fullName, title: role === "MEMBER" ? "ADMINISTRATIVE MEMBER" : roleTitle(role),
    rows: personRows(m, m.assignedDistrict?.name ?? m.district.name, { label: "Alternate No.", value: m.alternateMobileNumber ?? "" }),
    address: joinAddress([m.addressLine1, m.addressLine2, m.city], m.addressPincode),
  };
}

// GET /api/auth/id-card — the logged-in user's own card. { card: null } until the permanent ID is issued.
export const getMyIdCard = async (req: Request, res: Response) => {
  const { userId, role, accountType } = (req as any).user;
  try {
    const u = await loadCard(userId, role, accountType);
    if (!u) return res.json({ available: false, card: null });
    if (!u.permanentId || u.status !== "APPROVED") return res.json({ available: true, card: null });
    return res.json({
      available: true,
      card: {
        id: u.permanentId, name: u.name, title: u.title, photo: u.profilePhoto,
        validUntil: u.validUntil, rows: u.rows, address: u.address,
      },
    });
  } catch (error) {
    console.error("Error building ID card:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};
