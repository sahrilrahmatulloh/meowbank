// Aturan transfer (FR-05). Dipakai server (sumber kebenaran) dan browser (umpan balik cepat),
// agar pesan di UI dan API selalu sama.

import { formatRupiah } from "@/lib/format";

export const TRANSFER_MIN = 10_000;
export const TRANSFER_MAX = 25_000_000;
export const DAILY_TRANSFER_LIMIT = 50_000_000;
export const NOTE_MAX_LENGTH = 50;
/** Biaya transfer (FR-05): sesama MeowBank gratis, ke FishBank Rp2.500. */
export const FEE_MEOWBANK = 0;
export const FEE_FISHBANK = 2_500;
export type BankCode = "MEOW" | "FISH";
export const BANK_NAMES: Record<BankCode, string> = { MEOW: "MeowBank", FISH: "FishBank" };

export function transferFee(bankCode: BankCode): number {
  return bankCode === "FISH" ? FEE_FISHBANK : FEE_MEOWBANK;
}

/** Di atas nominal ini transfer butuh OTP (FR-03). Tepat Rp1.000.000 belum butuh OTP. */
export const OTP_THRESHOLD = 1_000_000;

/** OTP demo (FR-03): kode selalu sama dan tertulis di layar. */
export const OTP_DEMO_CODE = "123456";
export const OTP_TTL_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 3;

export const ACCOUNT_NUMBER_PATTERN = /^\d{10}$/;

export const TRANSFER_MESSAGES = {
  accountRequired: "Nomor rekening wajib diisi.",
  accountFormat: "Nomor rekening harus 10 digit angka.",
  accountNotFound: "Nomor rekening tidak terdaftar.",
  sameAccount: "Tidak bisa transfer ke rekening sendiri.",
  amountRequired: "Nominal wajib diisi.",
  amountInteger: "Nominal harus berupa angka bulat.",
  amountPositive: "Nominal harus lebih dari 0.",
  amountTooSmall: `Nominal minimal ${formatRupiah(TRANSFER_MIN)}.`,
  amountTooLarge: `Nominal maksimal ${formatRupiah(TRANSFER_MAX)} per transaksi.`,
  dailyLimit: `Melebihi batas transfer harian ${formatRupiah(DAILY_TRANSFER_LIMIT)}.`,
  insufficientBalance: "Saldo tidak cukup.",
  noteType: "Berita harus berupa teks.",
  noteTooLong: `Berita maksimal ${NOTE_MAX_LENGTH} karakter.`,
  bankInvalid: "Bank harus MEOW (MeowBank) atau FISH (FishBank).",
} as const;

export type AmountRuleCode = "AMOUNT_TOO_SMALL" | "AMOUNT_TOO_LARGE" | "INSUFFICIENT_BALANCE";

/** Aturan nominal yang bisa dicek tanpa server (batas harian dicek server). */
export function checkAmountRules(amount: number, fee: number, balance: number): { code: AmountRuleCode; message: string } | null {
  if (amount < TRANSFER_MIN) return { code: "AMOUNT_TOO_SMALL", message: TRANSFER_MESSAGES.amountTooSmall };
  if (amount > TRANSFER_MAX) return { code: "AMOUNT_TOO_LARGE", message: TRANSFER_MESSAGES.amountTooLarge };
  if (amount + fee > balance) return { code: "INSUFFICIENT_BALANCE", message: TRANSFER_MESSAGES.insufficientBalance };
  return null;
}

/** "1.250.000" atau "1250000" -> 1250000; teks selain angka dan titik ribuan -> NaN. */
export function parseRupiahInput(value: string): number {
  const digits = value.replace(/\./g, "").trim();
  if (!/^\d+$/.test(digits)) return Number.NaN;
  return Number(digits);
}

/** Pemisah ribuan otomatis saat mengetik: "1250000" -> "1.250.000". */
export function formatRupiahInput(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
