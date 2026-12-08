import "server-only";

import { TRANSFER_MESSAGES } from "@/lib/transfer-rules";

/** Kode error API (bahasa Inggris, PRD Bagian 10 no. 1). Pesan untuk pengguna tetap Bahasa Indonesia. */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_JSON"
  | "INVALID_CREDENTIALS"
  | "UNAUTHORIZED"
  | "SESSION_EXPIRED"
  | "ACCOUNT_LOCKED"
  | "LOGIN_TEMPORARILY_LOCKED"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "ACCOUNT_NOT_FOUND"
  | "TRANSFER_NOT_FOUND"
  | "TRANSACTION_NOT_FOUND"
  | "SAME_ACCOUNT"
  | "AMOUNT_TOO_SMALL"
  | "AMOUNT_TOO_LARGE"
  | "DAILY_LIMIT_EXCEEDED"
  | "INSUFFICIENT_BALANCE"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "IDEMPOTENCY_KEY_REUSED"
  | "PAYEE_NOT_FOUND"
  | "PAYEE_ALREADY_EXISTS"
  | "NICKNAME_TAKEN"
  | "PAYEE_LIMIT_REACHED"
  | "NOTIFICATION_NOT_FOUND"
  | "SERVICE_UNAVAILABLE"
  | "SANDBOX_BUSY"
  | "RATE_LIMITED"
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_ATTEMPTS_EXCEEDED"
  | "OTP_NOT_FOUND"
  | "OTP_MISMATCH"
  | "INTERNAL_ERROR";

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fields?: FieldErrors,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }

  toBody() {
    return { error: { code: this.code, message: this.message, ...(this.fields && { fields: this.fields }) } };
  }
}

export const errors = {
  validation: (fields: FieldErrors) =>
    new ApiError(400, "VALIDATION_ERROR", "Data yang dikirim belum valid.", fields),
  invalidJson: () => new ApiError(400, "INVALID_JSON", "Body permintaan harus berupa JSON yang valid."),
  invalidCredentials: () => new ApiError(401, "INVALID_CREDENTIALS", "Username atau password salah."),
  unauthorized: () => new ApiError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu."),
  sessionExpired: () =>
    new ApiError(401, "SESSION_EXPIRED", "Sesi berakhir karena tidak ada aktivitas selama 30 menit. Silakan masuk kembali."),
  accountLocked: () => new ApiError(403, "ACCOUNT_LOCKED", "Akun terkunci."),
  loginTemporarilyLocked: (retryAfterSeconds: number) =>
    new ApiError(
      403,
      "LOGIN_TEMPORARILY_LOCKED",
      "Password salah 3 kali. Login akun ini dikunci selama 5 menit.",
      undefined,
      { "Retry-After": String(Math.max(1, Math.ceil(retryAfterSeconds))) },
    ),
  notFound: () => new ApiError(404, "NOT_FOUND", "Endpoint tidak ditemukan."),
  methodNotAllowed: (allow: string) =>
    new ApiError(405, "METHOD_NOT_ALLOWED", "Method ini tidak didukung untuk endpoint ini.", undefined, { Allow: allow }),
  accountNotFound: (status: 404 | 422) =>
    new ApiError(status, "ACCOUNT_NOT_FOUND", TRANSFER_MESSAGES.accountNotFound, status === 422 ? { accountNumber: TRANSFER_MESSAGES.accountNotFound } : undefined),
  transferNotFound: () => new ApiError(404, "TRANSFER_NOT_FOUND", "Transfer tidak ditemukan."),
  transactionNotFound: () => new ApiError(404, "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan."),
  /** Aturan bisnis (422) yang berkaitan dengan satu field. */
  rule: (code: ErrorCode, message: string, field: string) => new ApiError(422, code, message, { [field]: message }),
  idempotencyKeyRequired: () =>
    new ApiError(400, "IDEMPOTENCY_KEY_REQUIRED", "Header Idempotency-Key wajib diisi (1 sampai 100 karakter)."),
  idempotencyKeyReused: () =>
    new ApiError(409, "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key ini sudah dipakai untuk transfer dengan data berbeda."),
  payeeNotFound: () => new ApiError(404, "PAYEE_NOT_FOUND", "Penerima favorit tidak ditemukan."),
  notificationNotFound: () => new ApiError(404, "NOTIFICATION_NOT_FOUND", "Notifikasi tidak ditemukan."),
  conflict: (code: ErrorCode, message: string, field: string) => new ApiError(409, code, message, { [field]: message }),
  randomError: () =>
    new ApiError(500, "INTERNAL_ERROR", "Terjadi gangguan sementara (Mode Latihan: error acak). Silakan coba lagi."),
  rateLimited: (retryAfterSeconds: number, limit: number) =>
    new ApiError(429, "RATE_LIMITED", `Terlalu banyak permintaan (maksimal ${limit} per menit). Coba lagi dalam ${retryAfterSeconds} detik.`, undefined, {
      "Retry-After": String(retryAfterSeconds),
      "X-RateLimit-Limit": String(limit),
    }),
  sandboxBusy: () =>
    new ApiError(503, "SANDBOX_BUSY", "Sandbox sedang memproses permintaan lain. Coba lagi sebentar.", undefined, { "Retry-After": "1" }),
  serviceUnavailable: () =>
    new ApiError(503, "SERVICE_UNAVAILABLE", "Layanan sandbox belum siap. Coba lagi nanti."),
};
