import "server-only";

import { mutateSandbox, type Session } from "./auth";
import { errors, type FieldErrors } from "./errors";
import type { PracticeSettings } from "./seed";

/**
 * Mode Latihan (FR-09).
 *
 * Mode bug menyalakan SEMUA bug yang ditanam sekaligus. Daftar id ada di bawah; penjelasan dan
 * kunci jawabannya sengaja TIDAK ditulis di MeowBank (PRD FR-09, Bagian 10 no. 3), melainkan di belajarautomation.
 * Setiap bug ditandai di kode dengan `isBugActive(session, "BUG-xx")`.
 */
export const BUG_IDS = ["BUG-01", "BUG-02", "BUG-03", "BUG-04", "BUG-05"] as const;
export type BugId = (typeof BUG_IDS)[number];

export function isBugActive(session: Session, id: BugId): boolean {
  return session.data.settings.bugMode && BUG_IDS.includes(id);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Jaringan lambat: 2 sampai 5 detik acak. */
export async function applySlowNetwork(session: Session) {
  if (session.data.settings.slowNetwork) await sleep(2000 + Math.random() * 3000);
}

/** Error acak: sekitar 10% permintaan API gagal dengan 500, sebelum ada data yang berubah. */
export function applyRandomError(session: Session) {
  if (session.data.settings.randomErrors && Math.random() < 0.1) throw errors.randomError();
}

export function toSettingsView(settings: PracticeSettings) {
  return { ...settings, activeBugs: settings.bugMode ? BUG_IDS.length : 0 };
}

const KEYS = ["bugMode", "slowNetwork", "randomErrors"] as const;

export async function updateSettings(session: Session, body: unknown): Promise<PracticeSettings> {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const fields: FieldErrors = {};
  for (const key of KEYS) {
    if (typeof input[key] !== "boolean") fields[key] = "Wajib diisi dengan true atau false.";
  }
  if (Object.keys(fields).length > 0) throw errors.validation(fields);
  const settings: PracticeSettings = { bugMode: input.bugMode as boolean, slowNetwork: input.slowNetwork as boolean, randomErrors: input.randomErrors as boolean };
  return mutateSandbox(session, () => {
    session.data.settings = settings;
    return settings;
  });
}
