import "server-only";

import { randomUUID } from "node:crypto";

import { ACCOUNT_NUMBER_PATTERN, TRANSFER_MESSAGES } from "@/lib/transfer-rules";
import { mutateSandbox, type Session } from "./auth";
import { errors, type FieldErrors } from "./errors";
import { isBugActive } from "./practice";
import { findAccount, type BankCode, type Payee } from "./seed";

/** Penerima Favorit (FR-07). */
export const MAX_PAYEES = 20;
export const NICKNAME_MAX_LENGTH = 30;

export const PAYEE_MESSAGES = {
  nicknameRequired: "Nama panggilan wajib diisi.",
  nicknameTooLong: `Nama panggilan maksimal ${NICKNAME_MAX_LENGTH} karakter.`,
  nicknameTaken: "Nama panggilan sudah dipakai.",
  alreadyExists: "Rekening ini sudah ada di penerima favorit.",
  limitReached: `Maksimal ${MAX_PAYEES} penerima favorit.`,
  bankInvalid: "Bank harus MEOW (MeowBank) atau FISH (FishBank).",
} as const;

export function parseBankCode(value: unknown, fields: FieldErrors, field = "bankCode"): BankCode {
  if (value === undefined || value === null || value === "") return "MEOW";
  if (value === "MEOW" || value === "FISH") return value;
  fields[field] = PAYEE_MESSAGES.bankInvalid;
  return "MEOW";
}

function validateNickname(session: Session, value: unknown, fields: FieldErrors): string {
  if (typeof value !== "string") {
    fields.nickname = PAYEE_MESSAGES.nicknameRequired;
    return "";
  }
  // BUG-02 (Mode Latihan)
  const nickname = isBugActive(session, "BUG-02") ? value : value.trim();
  if (!nickname) fields.nickname = PAYEE_MESSAGES.nicknameRequired;
  else if (nickname.length > NICKNAME_MAX_LENGTH) fields.nickname = PAYEE_MESSAGES.nicknameTooLong;
  return nickname;
}

function ensureUniqueNickname(session: Session, nickname: string, exceptId?: string) {
  const taken = session.data.payees.some((p) => p.id !== exceptId && p.nickname.toLowerCase() === nickname.toLowerCase());
  if (taken) throw errors.conflict("NICKNAME_TAKEN", PAYEE_MESSAGES.nicknameTaken, "nickname");
}

export function listPayees(session: Session) {
  return { data: session.data.payees, limit: MAX_PAYEES };
}

export async function addPayee(session: Session, body: unknown): Promise<Payee> {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const fields: FieldErrors = {};
  const accountNumber = typeof input.accountNumber === "string" ? input.accountNumber.trim() : "";
  if (!accountNumber) fields.accountNumber = TRANSFER_MESSAGES.accountRequired;
  else if (!ACCOUNT_NUMBER_PATTERN.test(accountNumber)) fields.accountNumber = TRANSFER_MESSAGES.accountFormat;
  const bankCode = parseBankCode(input.bankCode, fields);
  const nickname = validateNickname(session, input.nickname, fields);
  if (Object.keys(fields).length > 0) throw errors.validation(fields);

  // Tambah penerima selalu lewat cek rekening (FR-07).
  const account = findAccount(accountNumber, bankCode);
  if (!account) throw errors.accountNotFound(422);

  return mutateSandbox(session, () => {
    const data = session.data;
    if (bankCode === "MEOW" && accountNumber === data.profile.accountNumber) {
      throw errors.rule("SAME_ACCOUNT", TRANSFER_MESSAGES.sameAccount, "accountNumber");
    }
    if (data.payees.some((p) => p.accountNumber === accountNumber && p.bankCode === bankCode)) {
      throw errors.conflict("PAYEE_ALREADY_EXISTS", PAYEE_MESSAGES.alreadyExists, "accountNumber");
    }
    ensureUniqueNickname(session, nickname);
    if (data.payees.length >= MAX_PAYEES) throw errors.rule("PAYEE_LIMIT_REACHED", PAYEE_MESSAGES.limitReached, "accountNumber");

    const payee: Payee = { id: `pye_${randomUUID()}`, nickname, bankCode, accountNumber, ownerName: account.name };
    data.payees.push(payee);
    return payee;
  });
}

/** Detail satu penerima (AUD-05). */
export function findPayee(session: Session, id: string): Payee {
  const payee = session.data.payees.find((p) => p.id === id);
  if (!payee) throw errors.payeeNotFound();
  return payee;
}

export async function renamePayee(session: Session, id: string, body: unknown): Promise<Payee> {
  const fields: FieldErrors = {};
  const nickname = validateNickname(session, ((body && typeof body === "object" ? body : {}) as Record<string, unknown>).nickname, fields);
  if (Object.keys(fields).length > 0) throw errors.validation(fields);
  return mutateSandbox(session, () => {
    const payee = findPayee(session, id);
    ensureUniqueNickname(session, nickname, id);
    payee.nickname = nickname;
    return payee;
  });
}

export async function deletePayee(session: Session, id: string) {
  await mutateSandbox(session, () => {
    findPayee(session, id);
    session.data.payees = session.data.payees.filter((p) => p.id !== id);
  });
}
