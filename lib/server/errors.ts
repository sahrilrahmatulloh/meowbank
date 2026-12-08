import "server-only";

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
  | "SERVICE_UNAVAILABLE"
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
  serviceUnavailable: () =>
    new ApiError(503, "SERVICE_UNAVAILABLE", "Layanan sandbox belum siap. Coba lagi nanti."),
};
