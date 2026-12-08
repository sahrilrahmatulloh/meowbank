import "server-only";

import type { Transaction } from "./seed";

/** Nilai CSV: dikutip bila mengandung koma, kutip, atau baris baru (RFC 4180). */
function cell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** "2026-12-08 14:05" dalam WIB. */
function wibDateTime(iso: string): string {
  return new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
}

/**
 * Mutasi sebagai CSV (FR-06): koma sebagai pemisah, nominal angka bulat bertanda (+ masuk, - keluar),
 * tanggal WIB. Diawali BOM UTF-8 agar Excel membaca huruf dengan benar.
 */
export function transactionsToCsv(transactions: Transaction[]): string {
  const header = ["Tanggal (WIB)", "Keterangan", "Jenis", "Nominal", "Saldo Akhir", "Referensi"];
  const rows = transactions.map((tx) => [
    wibDateTime(tx.createdAt),
    tx.description,
    tx.type === "credit" ? "Masuk" : "Keluar",
    tx.type === "credit" ? tx.amount : -tx.amount,
    tx.balanceAfter,
    tx.reference,
  ]);
  return "﻿" + [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
