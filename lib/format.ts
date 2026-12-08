// Format Rupiah dan tanggal Indonesia.

const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** 12500000 -> "Rp12.500.000", -10000 -> "-Rp10.000" (gaya PRD FR-04). */
export function formatRupiah(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rp${numberFormat.format(Math.abs(Math.round(amount)))}`;
}

const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** "8 Desember 2026 pukul 14.05 WIB" */
export function formatTanggalWaktu(value: string | number | Date): string {
  return `${dateTimeFormat.format(new Date(value))} WIB`;
}

const shortDateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** "8 Des 2026, 14.05" untuk tabel. */
export function formatTanggalPendek(value: string | number | Date): string {
  return shortDateTimeFormat.format(new Date(value));
}
