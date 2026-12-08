import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { OTP_DEMO_CODE, OTP_MAX_ATTEMPTS, OTP_TTL_SECONDS } from "@/lib/transfer-rules";
import { ApiError, errors, type ErrorCode } from "./errors";
import { getStore } from "./store";

/**
 * OTP demo (FR-03): dipakai saat login akun `mochi` dan transfer di atas Rp1.000.000.
 * Kode selalu 123456, kedaluwarsa 60 detik (bisa dikirim ulang), dan 3 kali salah membatalkan proses.
 * Tantangan OTP disimpan terpisah dari sandbox dengan token acak.
 */
export type OtpPurpose = "login" | "transfer";

interface OtpChallenge {
  purpose: OtpPurpose;
  username: string;
  clientId?: string;
  /** Untuk transfer: sandbox dan sidik data transfer yang disetujui. */
  sandboxId?: string;
  fingerprint?: string;
  expiresAt: number;
  attempts: number;
}

/** Catatan tantangan disimpan lebih lama dari umur kode, agar "kedaluwarsa" bisa dibedakan dari "tidak ada". */
const RECORD_TTL_SECONDS = 15 * 60;
const otpKey = (token: string) => `mb:otp:${createHash("sha256").update(token).digest("hex")}`;

export const OTP_MESSAGE = `Masukkan kode OTP. Kode OTP demo: ${OTP_DEMO_CODE}.`;

export interface OtpIssued {
  otpToken: string;
  expiresIn: number;
  expiresAt: string;
}

function issued(token: string, challenge: OtpChallenge): OtpIssued {
  return { otpToken: token, expiresIn: OTP_TTL_SECONDS, expiresAt: new Date(challenge.expiresAt).toISOString() };
}

export async function createOtpChallenge(data: Omit<OtpChallenge, "expiresAt" | "attempts">): Promise<OtpIssued> {
  const token = `otp_${randomBytes(24).toString("base64url")}`;
  const challenge: OtpChallenge = { ...data, expiresAt: Date.now() + OTP_TTL_SECONDS * 1000, attempts: 0 };
  await getStore().set(otpKey(token), challenge, RECORD_TTL_SECONDS);
  return issued(token, challenge);
}

/**
 * Status HTTP per tujuan: OTP login adalah kegagalan autentikasi (401/403), sedangkan OTP transfer
 * adalah aturan bisnis (422), agar klien tidak mengira sesinya berakhir.
 */
function otpError(purpose: OtpPurpose, code: ErrorCode, message: string, fields?: Record<string, string>): ApiError {
  if (code === "OTP_NOT_FOUND") return new ApiError(404, code, message);
  const status = purpose === "transfer" ? 422 : code === "OTP_ATTEMPTS_EXCEEDED" ? 403 : 401;
  return new ApiError(status, code, message, fields);
}

const notFound = (purpose: OtpPurpose) =>
  otpError(purpose, "OTP_NOT_FOUND", "Sesi OTP tidak ditemukan atau sudah selesai. Silakan ulangi dari awal.");

export function validateOtpCode(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw errors.validation({ [field]: "Kode OTP wajib diisi." });
  if (!/^\d{6}$/.test(value.trim())) throw errors.validation({ [field]: "Kode OTP harus 6 digit angka." });
  return value.trim();
}

/**
 * Memeriksa kode. Berhasil: tantangan dihapus (sekali pakai) dan dikembalikan.
 * `expect` memastikan OTP dipakai untuk hal yang sama dengan saat diminta.
 */
export async function verifyOtp(
  token: string,
  code: string,
  purpose: OtpPurpose,
  expect: { sandboxId?: string; fingerprint?: string } = {},
): Promise<OtpChallenge> {
  const store = getStore();
  const key = otpKey(token);
  const challenge = await store.get<OtpChallenge>(key);
  if (!challenge || challenge.purpose !== purpose) throw notFound(purpose);
  if (expect.sandboxId && challenge.sandboxId !== expect.sandboxId) throw notFound(purpose);
  if (expect.fingerprint && challenge.fingerprint !== expect.fingerprint) {
    throw otpError(purpose, "OTP_MISMATCH", "OTP ini untuk data transfer yang berbeda. Silakan ulangi dari awal.");
  }
  if (Date.now() > challenge.expiresAt) {
    throw otpError(purpose, "OTP_EXPIRED", "Kode OTP kedaluwarsa. Tekan Kirim ulang untuk mendapat kode baru.");
  }
  if (code !== OTP_DEMO_CODE) {
    challenge.attempts += 1;
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      await store.del(key);
      throw otpError(purpose, "OTP_ATTEMPTS_EXCEEDED", "Kode OTP salah 3 kali. Proses dibatalkan, silakan ulangi dari awal.");
    }
    await store.set(key, challenge, RECORD_TTL_SECONDS);
    const left = OTP_MAX_ATTEMPTS - challenge.attempts;
    const message = `Kode OTP salah. Sisa ${left} percobaan.`;
    throw otpError(purpose, "OTP_INVALID", message, { code: message });
  }
  await store.del(key);
  return challenge;
}

/** Kirim ulang: kode berlaku 60 detik lagi. Jumlah salah tidak di-reset. */
export async function resendOtp(token: string): Promise<OtpIssued> {
  const store = getStore();
  const key = otpKey(token);
  const challenge = await store.get<OtpChallenge>(key);
  if (!challenge) throw notFound("login");
  challenge.expiresAt = Date.now() + OTP_TTL_SECONDS * 1000;
  await store.set(key, challenge, RECORD_TTL_SECONDS);
  return issued(token, challenge);
}

/** Hook test: membuat kode OTP kedaluwarsa tanpa menunggu 60 detik. */
export async function testExpireOtp(token: string): Promise<boolean> {
  const store = getStore();
  const key = otpKey(token);
  const challenge = await store.get<OtpChallenge>(key);
  if (!challenge) return false;
  challenge.expiresAt = Date.now() - 1000;
  await store.set(key, challenge, RECORD_TTL_SECONDS);
  return true;
}
