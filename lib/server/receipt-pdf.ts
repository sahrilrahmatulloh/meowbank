import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";

import { DEMO_LABEL } from "@/lib/config";
import { formatRupiah, formatTanggalWaktu } from "@/lib/format";
import { BANK_NAMES } from "@/lib/transfer-rules";
import type { Transfer } from "./seed";

const ORANGE = rgb(0.76, 0.25, 0.05);
const DARK = rgb(0.11, 0.1, 0.09);
const MUTED = rgb(0.34, 0.33, 0.31);
const RED = rgb(0.72, 0.11, 0.11);

/** Font standar PDF hanya mendukung WinAnsi; karakter lain (mis. emoji di berita) diganti "?". */
function winAnsi(text: string): string {
  return [...text].map((c) => (/^[\x20-\x7e\xa0-\xff]$/.test(c) ? c : "?")).join("");
}

async function loadIcon(): Promise<Uint8Array | null> {
  try {
    return await readFile(path.join(process.cwd(), "public", "brand", "meowbank-icon.png"));
  } catch {
    return null; // Logo opsional; PDF tetap dibuat tanpa logo.
  }
}

/**
 * Bukti transfer sebagai PDF (FR-05 langkah 6). Diberi watermark dan peringatan bahwa ini dokumen demo,
 * agar tidak bisa dipakai sebagai bukti transfer palsu (PRD 1.3).
 */
export async function renderReceiptPdf(transfer: Transfer): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Bukti Transfer ${transfer.reference} (DEMO)`);
  pdf.setAuthor("MeowBank");
  pdf.setSubject(DEMO_LABEL);
  pdf.setCreator("MeowBank - bank demo untuk latihan testing");

  const page = pdf.addPage([420, 595]); // A5 tegak
  const { width, height } = page.getSize();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const text = (value: string, x: number, y: number, size: number, font = regular, color = DARK) =>
    page.drawText(winAnsi(value), { x, y, size, font, color });

  // Watermark
  page.drawText("DEMO", { x: 70, y: 180, size: 120, font: bold, color: rgb(0.93, 0.9, 0.87), rotate: degrees(35) });

  // Kepala
  page.drawRectangle({ x: 0, y: height - 70, width, height: 70, color: ORANGE });
  const iconBytes = await loadIcon();
  let titleX = 28;
  if (iconBytes) {
    const icon = await pdf.embedPng(iconBytes);
    page.drawImage(icon, { x: 24, y: height - 62, width: 54, height: 54 });
    titleX = 86;
  }
  text("MeowBank", titleX, height - 36, 20, bold, rgb(1, 1, 1));
  text("Bukti Transfer", titleX, height - 54, 11, regular, rgb(1, 1, 1));

  // Peringatan demo
  page.drawRectangle({ x: 24, y: height - 122, width: width - 48, height: 40, borderColor: RED, borderWidth: 1.2 });
  text("DOKUMEN DEMO - BUKAN BUKTI TRANSFER SUNGGUHAN", 34, height - 99, 9.5, bold, RED);
  text(`${DEMO_LABEL}. Tidak ada uang yang berpindah.`, 34, height - 113, 8.5, regular, RED);

  text("Transfer berhasil", 24, height - 152, 15, bold);

  const rows: [string, string][] = [
    ["Nomor referensi", transfer.reference],
    ["Waktu", formatTanggalWaktu(transfer.createdAt)],
    ["Dari", `${transfer.from.name} - ${transfer.from.accountNumber}`],
    ["Ke", `${transfer.to.name} - ${transfer.to.accountNumber}`],
    ["Bank tujuan", BANK_NAMES[transfer.to.bankCode]],
    ["Nominal", formatRupiah(transfer.amount)],
    ["Biaya", transfer.fee === 0 ? "Gratis" : formatRupiah(transfer.fee)],
    ["Total", formatRupiah(transfer.total)],
    ["Berita", transfer.note ?? "-"],
  ];
  let y = height - 185;
  for (const [label, value] of rows) {
    text(label, 24, y, 9.5, regular, MUTED);
    text(value, 140, y, 10.5, label === "Total" ? bold : regular);
    page.drawLine({ start: { x: 24, y: y - 8 }, end: { x: width - 24, y: y - 8 }, thickness: 0.5, color: rgb(0.9, 0.87, 0.83) });
    y -= 28;
  }

  text(`ID transfer: ${transfer.id}`, 24, 44, 7.5, regular, MUTED);
  text(`Dibuat oleh MeowBank, ${DEMO_LABEL.toLowerCase()}. Semua nama dan rekening fiktif.`, 24, 30, 7.5, regular, MUTED);

  return pdf.save();
}
