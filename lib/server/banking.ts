import "server-only";

import { randomUUID } from "node:crypto";

import { addDays, daysBetween, isValidDateKey, wibDateKey } from "@/lib/dates";
import {
  ACCOUNT_NUMBER_PATTERN,
  BANK_NAMES,
  DAILY_TRANSFER_LIMIT,
  NOTE_MAX_LENGTH,
  OTP_THRESHOLD,
  TRANSFER_MAX,
  TRANSFER_MESSAGES,
  TRANSFER_MIN,
  transferFee,
} from "@/lib/transfer-rules";
import { mutateSandbox, type Session } from "./auth";
import { ApiError, errors, type FieldErrors } from "./errors";
import { addTransferNotification } from "./notifications";
import { createOtpChallenge, validateOtpCode, verifyOtp, type OtpIssued } from "./otp";
import { isBugActive } from "./practice";
import { findAccount, makeReference, type BankCode, type Counterparty, type Transaction, type Transfer } from "./seed";

// ---------------------------------------------------------------------------
// Cek rekening (FR-05 langkah 2)
// ---------------------------------------------------------------------------

export function lookupAccount(accountNumber: string, bankCodeRaw: string | null = null): Counterparty {
  const value = accountNumber.trim();
  const fields: FieldErrors = {};
  if (!ACCOUNT_NUMBER_PATTERN.test(value)) fields.accountNumber = TRANSFER_MESSAGES.accountFormat;
  const bankCode = bankCodeRaw === null || bankCodeRaw === "" ? "MEOW" : bankCodeRaw;
  if (bankCode !== "MEOW" && bankCode !== "FISH") fields.bankCode = TRANSFER_MESSAGES.bankInvalid;
  if (Object.keys(fields).length > 0) throw errors.validation(fields);
  const account = findAccount(value, bankCode as BankCode);
  if (!account) throw errors.accountNotFound(404);
  return account;
}

// ---------------------------------------------------------------------------
// Transfer (FR-05)
// ---------------------------------------------------------------------------

export interface TransferInput {
  bankCode: BankCode;
  accountNumber: string;
  amount: number;
  note: string | null;
}

/** Data OTP opsional di body transfer (langkah kedua untuk nominal di atas Rp1.000.000). */
interface TransferOtp {
  otpToken: string;
  otpCode: string;
}

export function validateTransferInput(body: unknown, truncateLongNote = false): TransferInput & { otp: TransferOtp | null } {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const fields: FieldErrors = {};

  let bankCode: BankCode = "MEOW";
  if (input.bankCode !== undefined && input.bankCode !== null && input.bankCode !== "") {
    if (input.bankCode === "MEOW" || input.bankCode === "FISH") bankCode = input.bankCode;
    else fields.bankCode = TRANSFER_MESSAGES.bankInvalid;
  }

  const accountNumber = typeof input.accountNumber === "string" ? input.accountNumber.trim() : "";
  if (!accountNumber) fields.accountNumber = TRANSFER_MESSAGES.accountRequired;
  else if (!ACCOUNT_NUMBER_PATTERN.test(accountNumber)) fields.accountNumber = TRANSFER_MESSAGES.accountFormat;

  const rawAmount = input.amount;
  if (rawAmount === undefined || rawAmount === null || rawAmount === "") fields.amount = TRANSFER_MESSAGES.amountRequired;
  else if (typeof rawAmount !== "number" || !Number.isSafeInteger(rawAmount)) fields.amount = TRANSFER_MESSAGES.amountInteger;
  else if (rawAmount <= 0) fields.amount = TRANSFER_MESSAGES.amountPositive;

  let note: string | null = null;
  if (input.note !== undefined && input.note !== null) {
    if (typeof input.note !== "string") fields.note = TRANSFER_MESSAGES.noteType;
    else if (input.note.trim().length > NOTE_MAX_LENGTH && !truncateLongNote) fields.note = TRANSFER_MESSAGES.noteTooLong;
    else note = input.note.trim().slice(0, NOTE_MAX_LENGTH) || null;
  }

  // otpToken dan otpCode harus dikirim berpasangan.
  let otp: TransferOtp | null = null;
  const hasToken = typeof input.otpToken === "string" && input.otpToken.trim() !== "";
  if (hasToken || input.otpCode !== undefined) {
    if (!hasToken) fields.otpToken = "otpToken wajib diisi bersama otpCode.";
    try {
      const otpCode = validateOtpCode(input.otpCode, "otpCode");
      if (hasToken) otp = { otpToken: (input.otpToken as string).trim(), otpCode };
    } catch (error) {
      if (error instanceof ApiError && error.fields) Object.assign(fields, error.fields);
      else throw error;
    }
  }

  if (Object.keys(fields).length > 0) throw errors.validation(fields);
  return { bankCode, accountNumber, amount: rawAmount as number, note, otp };
}

/** Jumlah nominal transfer keluar hari ini (WIB), untuk batas harian. Biaya tidak dihitung. */
export function dailyTransferUsed(session: Session, now = Date.now()): number {
  const today = wibDateKey(now);
  return session.data.transfers.filter((t) => wibDateKey(t.createdAt) === today).reduce((sum, t) => sum + t.amount, 0);
}

const IDEMPOTENCY_KEY_PATTERN = /^[\x21-\x7e]{1,100}$/;

export type TransferResult =
  | { kind: "created"; transfer: Transfer }
  | { kind: "replayed"; transfer: Transfer }
  | ({ kind: "otp-required" } & OtpIssued);

/**
 * Buat transfer (FR-05). Nominal di atas Rp1.000.000 butuh dua langkah (FR-03):
 * 1. Kirim tanpa OTP -> `otp-required` dengan otpToken; belum ada yang berubah.
 * 2. Kirim ulang data yang sama + `otpToken` + `otpCode` -> transfer dibuat.
 */
export async function createTransfer(session: Session, body: unknown, idempotencyKey: string | null): Promise<TransferResult> {
  const key = idempotencyKey?.trim() ?? "";
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) throw errors.idempotencyKeyRequired();

  // BUG-05 (Mode Latihan)
  const { otp, ...input } = validateTransferInput(body, isBugActive(session, "BUG-05"));
  // Sidik data transfer tanpa OTP: dipakai untuk idempotensi dan untuk mengikat OTP ke transfer ini.
  const fingerprint = JSON.stringify(input);

  // Di bawah kunci sandbox: transfer bersamaan diproses bergiliran dengan saldo terbaru (AUD-01),
  // dan kunci idempotensi yang sama tidak bisa membuat dua transfer (AUD-02).
  return mutateSandbox(session, async (): Promise<TransferResult> => {
    const data = session.data;

    // Permintaan ulang dengan kunci yang sama tidak membuat transfer kedua (FR-10).
    const previous = data.idempotency[key];
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw errors.idempotencyKeyReused();
      const existing = data.transfers.find((t) => t.id === previous.transferId);
      if (existing) return { kind: "replayed", transfer: existing };
    }

    const recipient = findAccount(input.accountNumber, input.bankCode);
    if (!recipient) throw errors.accountNotFound(422);
    if (input.bankCode === "MEOW" && recipient.accountNumber === data.profile.accountNumber) {
      throw errors.rule("SAME_ACCOUNT", TRANSFER_MESSAGES.sameAccount, "accountNumber");
    }

    const fee = transferFee(input.bankCode);
    const total = input.amount + fee;
    // BUG-03 (Mode Latihan)
    const belowMin = isBugActive(session, "BUG-03") ? input.amount <= TRANSFER_MIN : input.amount < TRANSFER_MIN;
    if (belowMin) throw errors.rule("AMOUNT_TOO_SMALL", TRANSFER_MESSAGES.amountTooSmall, "amount");
    if (input.amount > TRANSFER_MAX) throw errors.rule("AMOUNT_TOO_LARGE", TRANSFER_MESSAGES.amountTooLarge, "amount");
    const now = Date.now();
    // Batas harian dihitung dari nominal saja (tanpa biaya), per hari kalender WIB (AUD-13).
    if (dailyTransferUsed(session, now) + input.amount > DAILY_TRANSFER_LIMIT) {
      throw errors.rule("DAILY_LIMIT_EXCEEDED", TRANSFER_MESSAGES.dailyLimit, "amount");
    }
    // Saldo harus cukup untuk nominal + biaya (FR-05).
    if (total > data.balance) throw errors.rule("INSUFFICIENT_BALANCE", TRANSFER_MESSAGES.insufficientBalance, "amount");

    // OTP diperiksa setelah semua aturan lolos, agar OTP tidak terbuang untuk transfer yang pasti ditolak.
    if (input.amount > OTP_THRESHOLD) {
      if (!otp) {
        const issued = await createOtpChallenge({ purpose: "transfer", username: session.username, sandboxId: session.sandboxId, fingerprint });
        return { kind: "otp-required", ...issued };
      }
      await verifyOtp(otp.otpToken, otp.otpCode, "transfer", { sandboxId: session.sandboxId, fingerprint });
    }

    const sequence = data.nextSequence++;
    const createdAt = new Date(now).toISOString();
    const reference = makeReference(now, sequence);
    const balanceAfter = data.balance - total;
    const from: Counterparty = { name: data.profile.name, accountNumber: data.profile.accountNumber, bankCode: "MEOW" };
    const bankSuffix = input.bankCode === "FISH" ? " (FishBank)" : "";

    const transfer: Transfer = {
      id: `trf_${randomUUID()}`,
      reference,
      status: "SUCCESS",
      createdAt,
      from,
      to: { ...recipient },
      amount: input.amount,
      fee,
      total,
      note: input.note,
      balanceAfter,
    };

    // Mutasi: nominal dan biaya dicatat sebagai baris terpisah dengan referensi sama, sama seperti seed (AUD-06).
    const lines: Transaction[] = [
      {
        id: `trx_${randomUUID()}`,
        reference,
        type: "debit",
        amount: input.amount,
        description: `Transfer ke ${recipient.name}${bankSuffix}${input.note ? ` - ${input.note}` : ""}`,
        counterparty: { ...recipient },
        balanceAfter: data.balance - input.amount,
        createdAt,
        transferId: transfer.id,
      },
    ];
    if (fee > 0) {
      lines.push({
        id: `trx_${randomUUID()}`,
        reference,
        type: "debit",
        amount: fee,
        description: `Biaya transfer ke ${BANK_NAMES[input.bankCode]}`,
        counterparty: null,
        balanceAfter,
        createdAt,
        transferId: transfer.id,
      });
    }

    data.balance = balanceAfter;
    data.transfers.push(transfer);
    // Terbaru dulu: baris biaya (bila ada) di atas baris nominal.
    data.transactions.unshift(...lines.reverse());
    data.idempotency[key] = { fingerprint, transferId: transfer.id };
    addTransferNotification(session, transfer);
    return { kind: "created", transfer };
  });
}

export function getTransfer(session: Session, id: string): Transfer {
  const transfer = session.data.transfers.find((t) => t.id === id);
  if (!transfer) throw errors.transferNotFound();
  return transfer;
}

// ---------------------------------------------------------------------------
// Mutasi (FR-06)
// ---------------------------------------------------------------------------

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;
export const MAX_RANGE_DAYS = 90;
export const SEARCH_MAX_LENGTH = 50;

export interface TransactionQuery {
  from?: string | null;
  to?: string | null;
  type?: string | null;
  q?: string | null;
  page?: string | null;
  pageSize?: string | null;
}

export interface TransactionFilters {
  from: string | null;
  to: string | null;
  type: "credit" | "debit" | null;
  q: string | null;
}

export interface TransactionPage {
  data: Transaction[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
  filters: TransactionFilters;
}

const blank = (v: string | null | undefined) => (v ?? "").trim();

function parsePositiveInt(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

export function parseTransactionQuery(query: TransactionQuery, now = Date.now()) {
  const fields: FieldErrors = {};

  const pageRaw = blank(query.page);
  const page = pageRaw ? parsePositiveInt(pageRaw, 1, 100_000) : 1;
  if (page === null) fields.page = "Halaman harus bilangan bulat mulai 1.";

  const sizeRaw = blank(query.pageSize);
  const pageSize = sizeRaw ? parsePositiveInt(sizeRaw, 1, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
  if (pageSize === null) fields.pageSize = `Jumlah per halaman harus 1 sampai ${MAX_PAGE_SIZE}.`;

  const typeRaw = blank(query.type);
  if (typeRaw && typeRaw !== "credit" && typeRaw !== "debit") fields.type = "Jenis harus credit (masuk) atau debit (keluar).";

  const q = blank(query.q);
  if (q.length > SEARCH_MAX_LENGTH) fields.q = `Kata kunci maksimal ${SEARCH_MAX_LENGTH} karakter.`;

  let from = blank(query.from) || null;
  let to = blank(query.to) || null;
  const today = wibDateKey(now);
  // Tanggal setelah hari ini (WIB) ditolak, sama dengan batas input di UI (AUD-07).
  if (from && !isValidDateKey(from)) fields.from = "Format tanggal harus YYYY-MM-DD.";
  else if (from && from > today) fields.from = "Tanggal tidak boleh setelah hari ini.";
  if (to && !isValidDateKey(to)) fields.to = "Format tanggal harus YYYY-MM-DD.";
  else if (to && to > today) fields.to = "Tanggal tidak boleh setelah hari ini.";
  if (!fields.from && !fields.to && (from || to)) {
    // Hanya salah satu diisi: lengkapi agar rentangnya tetap jelas dan tidak lebih dari 90 hari.
    if (from && !to) to = today;
    if (to && !from) from = addDays(to, -(MAX_RANGE_DAYS - 1));
    const span = daysBetween(from!, to!);
    if (span < 0) fields.from = "Tanggal awal tidak boleh setelah tanggal akhir.";
    else if (span + 1 > MAX_RANGE_DAYS) fields.to = `Rentang tanggal maksimal ${MAX_RANGE_DAYS} hari.`;
  }

  if (Object.keys(fields).length > 0) throw errors.validation(fields);
  return {
    page: page!,
    pageSize: pageSize!,
    filters: { from, to, type: (typeRaw || null) as TransactionFilters["type"], q: q || null },
  };
}

/**
 * Transaksi yang cocok dengan filter, terbaru dulu (FR-06). Kata kunci dicocokkan ke keterangan
 * dan nomor referensi (AUD-14). Urutan stabil: baris dengan waktu dan referensi sama (nominal dan
 * biaya satu transfer) tetap pada urutan tersimpan, yaitu biaya di atas nominal.
 */
function filterTransactions(session: Session, filters: TransactionFilters): Transaction[] {
  const needle = filters.q?.toLowerCase();
  const matches = session.data.transactions.filter((tx) => {
    if (filters.type && tx.type !== filters.type) return false;
    if (needle && !tx.description.toLowerCase().includes(needle) && !tx.reference.toLowerCase().includes(needle)) return false;
    if (filters.from && filters.to) {
      const day = wibDateKey(tx.createdAt);
      // BUG-01 (Mode Latihan)
      const afterEnd = isBugActive(session, "BUG-01") ? day >= filters.to : day > filters.to;
      if (day < filters.from || afterEnd) return false;
    }
    return true;
  });
  return matches.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.reference.localeCompare(a.reference));
}

export function listTransactions(session: Session, query: TransactionQuery, now = Date.now()): TransactionPage {
  const { page, pageSize, filters } = parseTransactionQuery(query, now);
  const matches = filterTransactions(session, filters);
  const totalItems = matches.length;
  return {
    data: matches.slice((page - 1) * pageSize, page * pageSize),
    // BUG-04 (Mode Latihan)
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.max(1, (isBugActive(session, "BUG-04") ? Math.floor : Math.ceil)(totalItems / pageSize)),
    },
    filters,
  };
}

/** Semua transaksi sesuai filter aktif (tanpa pagination), untuk unduh CSV (FR-06). */
export function exportTransactions(session: Session, query: TransactionQuery, now = Date.now()) {
  const { filters } = parseTransactionQuery({ ...query, page: null, pageSize: null }, now);
  return { filters, data: filterTransactions(session, filters) };
}

/** Detail satu transaksi (AUD-14). */
export function getTransaction(session: Session, id: string): Transaction {
  const transaction = session.data.transactions.find((tx) => tx.id === id);
  if (!transaction) throw errors.transactionNotFound();
  return transaction;
}
