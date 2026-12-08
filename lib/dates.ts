// Tanggal kalender mengikuti WIB (UTC+7, tanpa daylight saving).

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Tanggal WIB dalam format YYYY-MM-DD. */
export function wibDateKey(value: number | string | Date): string {
  return new Date(new Date(value).getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Waktu UTC (ms) untuk pukul 00.00 WIB pada tanggal YYYY-MM-DD. */
export function wibDayStart(dateKey: string): number {
  return Date.parse(`${dateKey}T00:00:00Z`) - WIB_OFFSET_MS;
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** Selisih hari kalender (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export function addDays(dateKey: string, days: number): string {
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Tanggal hari ini (WIB), YYYY-MM-DD. */
export function todayWib(): string {
  return wibDateKey(Date.now());
}
