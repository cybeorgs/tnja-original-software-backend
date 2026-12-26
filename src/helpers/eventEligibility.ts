import prisma from "../database/prisma.js";
import { competitionAge, eligibleAgeGroups, normalizeCategoryInput, tournamentAgeGroups } from "../modules/tournaments/categories.js";

/** "Yellow Belt with Red Bar", "Yellow with Red Bar", "1st Dan — Shodan", "1st Dan (Shodan)" → one key. */
const beltKey = (s: string) => s.toLowerCase().replace(/\bbelt\b/g, "").replace(/[^a-z0-9]/g, "");

/** The allowed belts' keys, or null when the event is open to all belts. */
function allowedBelts(eligibility: string | null | undefined): string[] | null {
  const parts = (eligibility || "").split(",").map((p) => p.trim().replace(/\s+and above$/i, "")).filter(Boolean);
  return parts.length ? parts.map(beltKey) : null;
}

/** What to store for the event form's belt eligibility: trimmed text, or null for open to all. */
export function normalizeBeltEligibility(value: unknown): string | null {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? text : null;
}

const istToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

/** The registration close date to store (yyyy-mm-dd, no later than the event's last day), or null. */
export function resolveRegistrationClose(value: unknown, date: unknown, endDate: unknown): { value: Date | null } | { error: string } {
  const text = typeof value === "string" ? value.trim().slice(0, 10) : "";
  if (!text) return { value: null };
  const close = new Date(text);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(close.getTime())) return { error: "Invalid registration close date" };
  const last = new Date(String(endDate || date));
  if (!Number.isNaN(last.getTime()) && text > last.toISOString().slice(0, 10)) {
    return { error: "Registration close date cannot be after the event's last day" };
  }
  return { value: close };
}

/** Message when the event's registration has closed (after its close date, India time), else null. */
export function eventRegistrationClosed(event: { registrationCloseDate: Date | null }): string | null {
  if (!event.registrationCloseDate) return null;
  const close = event.registrationCloseDate.toISOString().slice(0, 10);
  if (istToday() <= close) return null;
  const label = event.registrationCloseDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `Registration for this event closed on ${label}.`;
}

/** The event's player age groups to store: only for events open to players. */
export function normalizeEventCategory(category: unknown, participantTypes: string[]): { value: string | null } | { error: string } {
  const forPlayers = participantTypes.includes("ALL") || participantTypes.includes("STUDENT");
  return forPlayers ? normalizeCategoryInput(category) : { value: null };
}

/**
 * Why a player may not join an event (belt or age group), or null if they may. Other roles are
 * not checked: belts and age groups are only recorded for players.
 */
export async function eventPlayerProblem(
  event: { date: Date; beltEligibility: string | null; category: string | null },
  userId: string,
  role: string,
): Promise<string | null> {
  if (role !== "PLAYER") return null;
  const belts = allowedBelts(event.beltEligibility);
  const groups = tournamentAgeGroups(event.category);
  if (!belts && !groups.length) return null;

  const player = await prisma.student.findUnique({ where: { id: userId }, select: { belt: true, dob: true } });
  if (!player) return "Player not found.";

  if (belts) {
    if (!player.belt) return `This event is for ${event.beltEligibility} only. Please add your belt to your profile first.`;
    if (!belts.includes(beltKey(player.belt))) return `This event is for ${event.beltEligibility} only. Your belt is ${player.belt}.`;
  }
  if (groups.length) {
    if (!player.dob) return `This event is for ${groups.join(", ")} only. Please add your date of birth to your profile first.`;
    if (!eligibleAgeGroups(player.dob, event.date, event.category).length) {
      return `This event is for ${groups.join(", ")} only. You are ${competitionAge(player.dob, event.date)} for this event.`;
    }
  }
  return null;
}
