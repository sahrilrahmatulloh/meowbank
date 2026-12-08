// Spesifikasi OpenAPI 3.1 untuk /api/v1 (PRD FR-10, Tahap 4).
// Disajikan di /api/openapi.json dan ditampilkan dengan Swagger UI di /api/docs.
// tests/api/openapi.spec.ts memastikan setiap route terdokumentasi dan respons cocok dengan schema di sini.

import { DEMO_LABEL, DEMO_PASSWORD } from "@/lib/config";
import { DAILY_TRANSFER_LIMIT, FEE_FISHBANK, NOTE_MAX_LENGTH, OTP_DEMO_CODE, OTP_THRESHOLD, TRANSFER_MAX, TRANSFER_MIN } from "@/lib/transfer-rules";

type Json = Record<string, unknown>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const content = (schema: Json, example?: unknown) => ({ "application/json": { schema, ...(example !== undefined && { example }) } });
const ok = (description: string, schema: Json, example?: unknown) => ({ description, content: content(schema, example) });
const errorExample = (code: string, message: string, fields?: Record<string, string>) => ({ error: { code, message, ...(fields && { fields }) } });
const error = (description: string, code: string, message: string, fields?: Record<string, string>) => ({
  description,
  content: content(ref("Error"), errorExample(code, message, fields)),
});
const responseRef = (name: string) => ({ $ref: `#/components/responses/${name}` });
const auth = [{ bearerAuth: [] }, { cookieAuth: [] }];

/** Respons umum untuk endpoint yang butuh login. */
const authed = {
  "401": responseRef("Unauthorized"),
  "429": responseRef("RateLimited"),
  "500": responseRef("RandomError"),
};

const transferExample = {
  id: "trf_2f1c0b7e-0000-4000-8000-000000000001",
  reference: "MB2612081001",
  status: "SUCCESS",
  createdAt: "2026-12-08T07:05:00.000Z",
  from: { name: "Kimi Cat", accountNumber: "7701000001", bankCode: "MEOW" },
  to: { name: "Oyen Jingga", accountNumber: "7701000002", bankCode: "MEOW" },
  amount: 150000,
  fee: 0,
  total: 150000,
  note: "Bayar makan",
  balanceAfter: 62350000,
};

const transactionExample = {
  id: "trx_kimi_040",
  reference: "MB2612070040",
  type: "debit",
  amount: 220000,
  description: "Transfer ke Mendung Kelabu",
  counterparty: { name: "Mendung Kelabu", accountNumber: "7701000005", bankCode: "MEOW" },
  balanceAfter: 62500000,
  createdAt: "2026-12-07T09:20:00.000Z",
  transferId: null,
};

const payeeExample = { id: "pye_kimi_01", nickname: "Oyen", bankCode: "MEOW", accountNumber: "7701000002", ownerName: "Oyen Jingga" };

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "MeowBank API",
    version: "1.0.0",
    description: [
      `**${DEMO_LABEL}.** Bukan bank sungguhan: semua uang, rekening, dan data fiktif.`,
      "",
      `Masuk dengan akun demo (\`kimi\`, \`oyen\`, \`mochi\`, \`domino\`, \`mendung\`) dan password \`${DEMO_PASSWORD}\` lewat \`POST /auth/login\`,`,
      "lalu klik **Authorize** dan tempel token sebagai Bearer. Setiap login mendapat sandbox sendiri yang berlaku 24 jam sejak aktivitas terakhir.",
      "",
      "- Endpoint, field, dan kode error berbahasa Inggris; pesan error berbahasa Indonesia.",
      "- Format error seragam: `{ \"error\": { \"code\", \"message\", \"fields\"? } }`.",
      "- Rate limit 60 permintaan per menit per IP dan per token (`429` + `Retry-After`).",
      "- Permintaan yang mengubah data pada satu sandbox diproses bergiliran, jadi aman dikirim paralel.",
      "- Mode Latihan (`/sandbox/settings`) bisa membuat respons lambat atau gagal 500 secara acak.",
    ].join("\n"),
  },
  servers: [{ url: "/api/v1", description: "Server ini" }],
  tags: [
    { name: "Auth", description: "Masuk, OTP, dan keluar (FR-02, FR-03)" },
    { name: "Akun", description: "Profil, saldo, dan cek rekening (FR-04, FR-05)" },
    { name: "Transfer", description: "Transfer dan bukti transfer (FR-05)" },
    { name: "Mutasi", description: "Daftar transaksi, filter, dan CSV (FR-06)" },
    { name: "Penerima Favorit", description: "CRUD penerima (FR-07)" },
    { name: "Notifikasi", description: "Notifikasi (FR-12)" },
    { name: "Sandbox", description: "Reset data dan Mode Latihan (FR-08, FR-09)" },
  ],
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Masuk dengan akun demo",
        description: "Akun `mochi` menjawab `otpRequired: true` dengan `otpToken`; lanjutkan ke `POST /auth/otp`. Password salah 3 kali mengunci login 5 menit per klien (`X-Client-Id`).",
        parameters: [{ $ref: "#/components/parameters/ClientId" }],
        requestBody: { required: true, content: content(ref("LoginRequest"), { username: "kimi", password: DEMO_PASSWORD }) },
        responses: {
          "200": {
            description: "Berhasil, atau butuh OTP (akun mochi)",
            content: {
              "application/json": {
                schema: { oneOf: [ref("LoginResponse"), ref("OtpChallenge")] },
                examples: {
                  berhasil: { value: { token: "<token>", tokenType: "Bearer", expiresIn: 1800, user: { username: "kimi", name: "Kimi Cat" } } },
                  butuhOtp: { value: { otpRequired: true, otpToken: "otp_<token>", expiresIn: 60, expiresAt: "2026-12-08T07:06:00.000Z", message: `Masukkan kode OTP. Kode OTP demo: ${OTP_DEMO_CODE}.` } },
                },
              },
            },
          },
          "400": error("Validasi per field", "VALIDATION_ERROR", "Data yang dikirim belum valid.", { username: "Username wajib diisi.", password: "Password wajib diisi." }),
          "401": error("Username atau password salah", "INVALID_CREDENTIALS", "Username atau password salah."),
          "403": error("Akun terkunci (domino) atau login dikunci 5 menit", "ACCOUNT_LOCKED", "Akun terkunci."),
          "429": responseRef("RateLimited"),
        },
      },
    },
    "/auth/otp": {
      post: {
        tags: ["Auth"],
        summary: "Langkah kedua login akun OTP",
        description: `Kode OTP demo selalu \`${OTP_DEMO_CODE}\`, berlaku 60 detik. 3 kali salah membatalkan proses.`,
        requestBody: { required: true, content: content(ref("OtpLoginRequest"), { otpToken: "otp_<token>", code: OTP_DEMO_CODE }) },
        responses: {
          "200": ok("Berhasil masuk", ref("LoginResponse")),
          "400": error("Validasi", "VALIDATION_ERROR", "Data yang dikirim belum valid.", { code: "Kode OTP harus 6 digit angka." }),
          "401": error("Kode salah (OTP_INVALID) atau kedaluwarsa (OTP_EXPIRED)", "OTP_INVALID", "Kode OTP salah. Sisa 2 percobaan."),
          "403": error("3 kali salah: proses dibatalkan", "OTP_ATTEMPTS_EXCEEDED", "Kode OTP salah 3 kali. Proses dibatalkan, silakan ulangi dari awal."),
          "404": error("otpToken tidak dikenal atau sudah dipakai", "OTP_NOT_FOUND", "Sesi OTP tidak ditemukan atau sudah selesai. Silakan ulangi dari awal."),
          "429": responseRef("RateLimited"),
        },
      },
    },
    "/auth/otp/resend": {
      post: {
        tags: ["Auth"],
        summary: "Kirim ulang OTP (login atau transfer)",
        description: "Kode berlaku 60 detik lagi. Jumlah salah tidak di-reset.",
        requestBody: { required: true, content: content(ref("OtpResendRequest"), { otpToken: "otp_<token>" }) },
        responses: {
          "200": ok("Kode baru berlaku", ref("OtpChallenge")),
          "400": responseRef("ValidationError"),
          "404": error("otpToken tidak dikenal", "OTP_NOT_FOUND", "Sesi OTP tidak ditemukan atau sudah selesai. Silakan ulangi dari awal."),
          "429": responseRef("RateLimited"),
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Keluar dan menghapus sandbox sesi ini",
        security: auth,
        responses: { "204": { description: "Berhasil keluar" }, "401": responseRef("Unauthorized"), "429": responseRef("RateLimited") },
      },
    },
    "/me": {
      get: {
        tags: ["Akun"],
        summary: "Profil, saldo, dan info sandbox",
        security: auth,
        responses: { "200": ok("Profil", ref("Me")), ...authed },
      },
    },
    "/accounts/{number}": {
      get: {
        tags: ["Akun"],
        summary: "Cek rekening: nama pemilik",
        security: auth,
        parameters: [
          { name: "number", in: "path", required: true, schema: { type: "string", pattern: "^\\d{10}$" }, example: "7701000002" },
          { name: "bankCode", in: "query", required: false, schema: ref("BankCode"), description: "Bawaan MEOW" },
        ],
        responses: {
          "200": ok("Rekening terdaftar", ref("Account"), { accountNumber: "7701000002", name: "Oyen Jingga", bankCode: "MEOW" }),
          "400": responseRef("ValidationError"),
          "404": error("Tidak terdaftar", "ACCOUNT_NOT_FOUND", "Nomor rekening tidak terdaftar."),
          ...authed,
        },
      },
    },
    "/transfers": {
      post: {
        tags: ["Transfer"],
        summary: "Buat transfer",
        description: [
          `Nominal Rp${TRANSFER_MIN.toLocaleString("id-ID")} sampai Rp${TRANSFER_MAX.toLocaleString("id-ID")} per transaksi, batas harian Rp${DAILY_TRANSFER_LIMIT.toLocaleString("id-ID")} (nominal saja, per hari WIB).`,
          `Ke FishBank biaya Rp${FEE_FISHBANK.toLocaleString("id-ID")}; saldo harus cukup untuk nominal + biaya.`,
          "",
          `**Di atas Rp${OTP_THRESHOLD.toLocaleString("id-ID")}:** jawaban pertama \`202\` dengan \`otpToken\` (belum ada yang berubah). Kirim ulang body yang sama ditambah \`otpToken\` dan \`otpCode\`.`,
          "",
          "**Idempotensi:** `Idempotency-Key` sama + body sama mengembalikan transfer yang sudah ada (`200`, `Idempotent-Replayed: true`); body berbeda `409`.",
        ].join("\n"),
        security: auth,
        parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
        requestBody: {
          required: true,
          content: content(ref("TransferRequest"), { bankCode: "MEOW", accountNumber: "7701000002", amount: 150000, note: "Bayar makan" }),
        },
        responses: {
          "201": {
            description: "Transfer dibuat",
            headers: {
              Location: { schema: { type: "string" }, description: "/api/v1/transfers/{id}" },
              "Idempotent-Replayed": { schema: { type: "string", enum: ["false"] } },
            },
            content: content(ref("Transfer"), transferExample),
          },
          "200": {
            description: "Replay: Idempotency-Key dan body sama dengan transfer yang sudah ada",
            headers: { "Idempotent-Replayed": { schema: { type: "string", enum: ["true"] } } },
            content: content(ref("Transfer"), transferExample),
          },
          "202": ok("Butuh OTP (nominal di atas Rp1.000.000)", ref("OtpChallenge")),
          "400": error("Validasi atau header Idempotency-Key tidak ada", "VALIDATION_ERROR", "Data yang dikirim belum valid.", { amount: "Nominal harus berupa angka bulat." }),
          "404": error("otpToken tidak dikenal", "OTP_NOT_FOUND", "Sesi OTP tidak ditemukan atau sudah selesai. Silakan ulangi dari awal."),
          "409": error("Idempotency-Key dipakai untuk body berbeda", "IDEMPOTENCY_KEY_REUSED", "Idempotency-Key ini sudah dipakai untuk transfer dengan data berbeda."),
          "422": error(
            "Aturan bisnis: AMOUNT_TOO_SMALL, AMOUNT_TOO_LARGE, DAILY_LIMIT_EXCEEDED, INSUFFICIENT_BALANCE, SAME_ACCOUNT, ACCOUNT_NOT_FOUND, OTP_INVALID, OTP_EXPIRED, OTP_ATTEMPTS_EXCEEDED, OTP_MISMATCH",
            "INSUFFICIENT_BALANCE",
            "Saldo tidak cukup.",
            { amount: "Saldo tidak cukup." },
          ),
          "503": responseRef("SandboxBusy"),
          ...authed,
        },
      },
    },
    "/transfers/{id}": {
      get: {
        tags: ["Transfer"],
        summary: "Detail transfer",
        security: auth,
        parameters: [{ $ref: "#/components/parameters/TransferId" }],
        responses: {
          "200": ok("Detail", ref("Transfer"), transferExample),
          "404": error("Tidak ditemukan di sandbox ini", "TRANSFER_NOT_FOUND", "Transfer tidak ditemukan."),
          ...authed,
        },
      },
    },
    "/transfers/{id}/receipt": {
      get: {
        tags: ["Transfer"],
        summary: "Unduh bukti transfer (PDF)",
        description: "PDF berlabel demo dan berwatermark. Nama file: `bukti-transfer-{reference}.pdf`.",
        security: auth,
        parameters: [{ $ref: "#/components/parameters/TransferId" }],
        responses: {
          "200": { description: "PDF", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } },
          "404": error("Tidak ditemukan", "TRANSFER_NOT_FOUND", "Transfer tidak ditemukan."),
          ...authed,
        },
      },
    },
    "/transactions": {
      get: {
        tags: ["Mutasi"],
        summary: "Mutasi dengan filter dan pagination",
        description: "Terbaru dulu. Rentang tanggal WIB, inklusif, maksimal 90 hari, tidak boleh setelah hari ini. Bila hanya satu tanggal diisi, yang lain dilengkapi.",
        security: auth,
        parameters: [
          ...["from", "to"].map((name) => ({ name, in: "query", schema: { type: "string", format: "date" }, example: "2026-11-01" })),
          { name: "type", in: "query", schema: { type: "string", enum: ["credit", "debit"] }, description: "credit = masuk, debit = keluar" },
          { name: "q", in: "query", schema: { type: "string", maxLength: 50 }, description: "Cari di keterangan dan nomor referensi" },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
          { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 10 } },
        ],
        responses: {
          "200": ok("Satu halaman mutasi", ref("TransactionPage")),
          "400": error("Filter tidak valid", "VALIDATION_ERROR", "Data yang dikirim belum valid.", { to: "Rentang tanggal maksimal 90 hari." }),
          ...authed,
        },
      },
    },
    "/transactions/export": {
      get: {
        tags: ["Mutasi"],
        summary: "Unduh mutasi CSV sesuai filter",
        description: "Query sama dengan GET /transactions (tanpa pagination). CSV UTF-8 dengan BOM, pemisah koma.",
        security: auth,
        parameters: ["from", "to", "type", "q"].map((name) => ({ name, in: "query", schema: { type: "string" } })),
        responses: {
          "200": {
            description: "CSV",
            content: { "text/csv": { schema: { type: "string" }, example: "Tanggal (WIB),Keterangan,Jenis,Nominal,Saldo Akhir,Referensi\r\n2026-12-07 16:20,Transfer ke Mendung Kelabu,Keluar,-220000,62500000,MB2612070040\r\n" } },
          },
          "400": responseRef("ValidationError"),
          ...authed,
        },
      },
    },
    "/transactions/{id}": {
      get: {
        tags: ["Mutasi"],
        summary: "Detail satu transaksi",
        security: auth,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" }, example: "trx_kimi_040" }],
        responses: {
          "200": ok("Detail", ref("Transaction"), transactionExample),
          "404": error("Tidak ditemukan", "TRANSACTION_NOT_FOUND", "Transaksi tidak ditemukan."),
          ...authed,
        },
      },
    },
    "/payees": {
      get: {
        tags: ["Penerima Favorit"],
        summary: "Daftar penerima favorit",
        security: auth,
        responses: { "200": ok("Daftar", ref("PayeeList")), ...authed },
      },
      post: {
        tags: ["Penerima Favorit"],
        summary: "Tambah penerima (lewat cek rekening)",
        security: auth,
        requestBody: { required: true, content: content(ref("PayeeCreate"), { accountNumber: "7701000006", bankCode: "MEOW", nickname: "Belang" }) },
        responses: {
          "201": { description: "Ditambahkan", headers: { Location: { schema: { type: "string" } } }, content: content(ref("Payee"), payeeExample) },
          "400": error("Validasi", "VALIDATION_ERROR", "Data yang dikirim belum valid.", { nickname: "Nama panggilan wajib diisi." }),
          "409": error("Nama panggilan dipakai (NICKNAME_TAKEN) atau rekening sudah ada (PAYEE_ALREADY_EXISTS)", "NICKNAME_TAKEN", "Nama panggilan sudah dipakai.", {
            nickname: "Nama panggilan sudah dipakai.",
          }),
          "422": error("ACCOUNT_NOT_FOUND, SAME_ACCOUNT, atau PAYEE_LIMIT_REACHED (maks. 20)", "PAYEE_LIMIT_REACHED", "Maksimal 20 penerima favorit."),
          "503": responseRef("SandboxBusy"),
          ...authed,
        },
      },
    },
    "/payees/{id}": {
      get: {
        tags: ["Penerima Favorit"],
        summary: "Detail penerima",
        security: auth,
        parameters: [{ $ref: "#/components/parameters/PayeeId" }],
        responses: { "200": ok("Detail", ref("Payee"), payeeExample), "404": responseRef("PayeeNotFound"), ...authed },
      },
      patch: {
        tags: ["Penerima Favorit"],
        summary: "Ubah nama panggilan",
        security: auth,
        parameters: [{ $ref: "#/components/parameters/PayeeId" }],
        requestBody: { required: true, content: content(ref("PayeeUpdate"), { nickname: "Oyen Gendut" }) },
        responses: {
          "200": ok("Diubah", ref("Payee")),
          "400": responseRef("ValidationError"),
          "404": responseRef("PayeeNotFound"),
          "409": error("Nama panggilan dipakai", "NICKNAME_TAKEN", "Nama panggilan sudah dipakai."),
          "503": responseRef("SandboxBusy"),
          ...authed,
        },
      },
      delete: {
        tags: ["Penerima Favorit"],
        summary: "Hapus penerima",
        security: auth,
        parameters: [{ $ref: "#/components/parameters/PayeeId" }],
        responses: { "204": { description: "Dihapus" }, "404": responseRef("PayeeNotFound"), "503": responseRef("SandboxBusy"), ...authed },
      },
    },
    "/notifications": {
      get: {
        tags: ["Notifikasi"],
        summary: "Notifikasi, terbaru dulu",
        security: auth,
        responses: { "200": ok("Daftar", ref("NotificationList")), ...authed },
      },
    },
    "/notifications/{id}": {
      patch: {
        tags: ["Notifikasi"],
        summary: "Tandai dibaca atau belum",
        security: auth,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" }, example: "ntf_welcome" }],
        requestBody: { required: true, content: content({ type: "object", required: ["read"], properties: { read: { type: "boolean" } } }, { read: true }) },
        responses: {
          "200": ok("Diubah", ref("Notification")),
          "400": responseRef("ValidationError"),
          "404": error("Tidak ditemukan", "NOTIFICATION_NOT_FOUND", "Notifikasi tidak ditemukan."),
          ...authed,
        },
      },
    },
    "/notifications/read-all": {
      post: {
        tags: ["Notifikasi"],
        summary: "Tandai semua dibaca",
        security: auth,
        responses: { "200": ok("Daftar terbaru", ref("NotificationList")), ...authed },
      },
    },
    "/sandbox/reset": {
      post: {
        tags: ["Sandbox"],
        summary: "Reset data sandbox ke kondisi awal",
        description: "Mengembalikan saldo, mutasi, penerima, profil, notifikasi, Mode Latihan, dan kunci login klien ini.",
        security: auth,
        responses: {
          "200": ok("Direset", ref("ResetResponse"), { message: "Data sandbox sudah dikembalikan ke kondisi awal.", seedVersion: "1.2.0", resetAt: "2026-12-08T07:05:00.000Z" }),
          ...authed,
        },
      },
    },
    "/sandbox/settings": {
      get: {
        tags: ["Sandbox"],
        summary: "Mode Latihan saat ini",
        description: "Tidak terkena jaringan lambat dan error acak, agar mode selalu bisa dimatikan.",
        security: auth,
        responses: { "200": ok("Pengaturan", ref("PracticeSettingsView")), "401": responseRef("Unauthorized"), "429": responseRef("RateLimited") },
      },
      put: {
        tags: ["Sandbox"],
        summary: "Ubah Mode Latihan",
        security: auth,
        requestBody: { required: true, content: content(ref("PracticeSettings"), { bugMode: true, slowNetwork: false, randomErrors: false }) },
        responses: {
          "200": ok("Disimpan", ref("PracticeSettingsView")),
          "400": responseRef("ValidationError"),
          "401": responseRef("Unauthorized"),
          "429": responseRef("RateLimited"),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", description: "Token dari POST /auth/login. Berakhir setelah 30 menit tanpa aktivitas." },
      cookieAuth: { type: "apiKey", in: "cookie", name: "mb_session", description: "Dipasang otomatis saat login lewat web." },
    },
    parameters: {
      IdempotencyKey: {
        name: "Idempotency-Key",
        in: "header",
        required: true,
        schema: { type: "string", minLength: 1, maxLength: 100 },
        description: "Wajib. Kunci unik per transfer, mis. UUID.",
        example: "7f8c2a1e-9d4b-4c3a-8e2f-1b6d5a4c3e2f",
      },
      ClientId: {
        name: "X-Client-Id",
        in: "header",
        required: false,
        schema: { type: "string", pattern: "^[A-Za-z0-9_-]{1,100}$" },
        description: "Identitas klien untuk kunci login 5 menit. Tanpa header ini dipakai cookie mb_client, lalu IP.",
      },
      TransferId: { name: "id", in: "path", required: true, schema: { type: "string" }, example: transferExample.id },
      PayeeId: { name: "id", in: "path", required: true, schema: { type: "string" }, example: "pye_kimi_01" },
    },
    responses: {
      ValidationError: error("Validasi per field", "VALIDATION_ERROR", "Data yang dikirim belum valid.", { field: "Pesan per field." }),
      Unauthorized: error("Belum masuk (UNAUTHORIZED) atau sesi berakhir setelah 30 menit tanpa aktivitas (SESSION_EXPIRED)", "UNAUTHORIZED", "Silakan masuk terlebih dahulu."),
      PayeeNotFound: error("Tidak ditemukan", "PAYEE_NOT_FOUND", "Penerima favorit tidak ditemukan."),
      RateLimited: {
        description: "Terlalu banyak permintaan (60 per menit per IP dan per token)",
        headers: { "Retry-After": { schema: { type: "integer" } }, "X-RateLimit-Limit": { schema: { type: "integer" } } },
        content: content(ref("Error"), errorExample("RATE_LIMITED", "Terlalu banyak permintaan (maksimal 60 per menit). Coba lagi dalam 30 detik.")),
      },
      SandboxBusy: {
        description: "Sandbox terlalu lama sibuk memproses permintaan lain",
        headers: { "Retry-After": { schema: { type: "integer" } } },
        content: content(ref("Error"), errorExample("SANDBOX_BUSY", "Sandbox sedang memproses permintaan lain. Coba lagi sebentar.")),
      },
      RandomError: error("Hanya di Mode Latihan: error acak", "INTERNAL_ERROR", "Terjadi gangguan sementara (Mode Latihan: error acak). Silakan coba lagi."),
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: { type: "string", description: "Kode error (bahasa Inggris)", example: "VALIDATION_ERROR" },
              message: { type: "string", description: "Pesan untuk pengguna (Bahasa Indonesia)" },
              fields: { type: "object", additionalProperties: { type: "string" }, description: "Pesan per field" },
            },
          },
        },
      },
      BankCode: { type: "string", enum: ["MEOW", "FISH"], description: "MEOW = MeowBank, FISH = FishBank" },
      LoginRequest: {
        type: "object",
        required: ["username", "password"],
        properties: { username: { type: "string", example: "kimi" }, password: { type: "string", example: DEMO_PASSWORD } },
      },
      LoginResponse: {
        type: "object",
        required: ["token", "tokenType", "expiresIn", "user"],
        properties: {
          token: { type: "string" },
          tokenType: { type: "string", const: "Bearer" },
          expiresIn: { type: "integer", description: "Detik tanpa aktivitas sebelum sesi berakhir", example: 1800 },
          user: { type: "object", required: ["username", "name"], properties: { username: { type: "string" }, name: { type: "string" } } },
        },
      },
      OtpChallenge: {
        type: "object",
        required: ["otpRequired", "otpToken", "expiresIn", "expiresAt", "message"],
        properties: {
          otpRequired: { type: "boolean", const: true },
          otpToken: { type: "string", pattern: "^otp_" },
          expiresIn: { type: "integer", example: 60 },
          expiresAt: { type: "string", format: "date-time" },
          message: { type: "string" },
        },
      },
      OtpLoginRequest: {
        type: "object",
        required: ["otpToken", "code"],
        properties: { otpToken: { type: "string" }, code: { type: "string", pattern: "^\\d{6}$", example: OTP_DEMO_CODE } },
      },
      OtpResendRequest: { type: "object", required: ["otpToken"], properties: { otpToken: { type: "string" } } },
      Counterparty: {
        type: "object",
        required: ["name", "accountNumber", "bankCode"],
        properties: { name: { type: "string" }, accountNumber: { type: "string", pattern: "^\\d{10}$" }, bankCode: ref("BankCode") },
      },
      Account: ref("Counterparty"),
      Me: {
        type: "object",
        required: ["username", "name", "accountNumber", "email", "phone", "avatarUrl", "balance", "dailyTransfer", "sandbox"],
        properties: {
          username: { type: "string", example: "kimi" },
          name: { type: "string", example: "Kimi Cat" },
          accountNumber: { type: "string", example: "7701000001" },
          email: { type: "string", format: "email", example: "kimi@meowbank.test" },
          phone: { type: "string", example: "081200000001" },
          avatarUrl: { type: "string", example: "/avatars/kimi.webp" },
          balance: { type: "integer", description: "Rupiah", example: 62500000 },
          dailyTransfer: {
            type: "object",
            required: ["limit", "used", "remaining"],
            properties: { limit: { type: "integer" }, used: { type: "integer" }, remaining: { type: "integer" } },
          },
          sandbox: {
            type: "object",
            required: ["id", "seedVersion", "createdAt", "expiresAt"],
            properties: {
              id: { type: "string", pattern: "^sbx_" },
              seedVersion: { type: "string", example: "1.2.0" },
              createdAt: { type: "string", format: "date-time" },
              expiresAt: { type: "string", format: "date-time" },
            },
          },
        },
      },
      TransferRequest: {
        type: "object",
        required: ["accountNumber", "amount"],
        properties: {
          bankCode: { ...ref("BankCode"), default: "MEOW" },
          accountNumber: { type: "string", pattern: "^\\d{10}$" },
          amount: { type: "integer", minimum: 1, description: `Rp${TRANSFER_MIN} sampai Rp${TRANSFER_MAX}` },
          note: { type: ["string", "null"], maxLength: NOTE_MAX_LENGTH },
          otpToken: { type: "string", description: "Langkah kedua untuk nominal di atas Rp1.000.000" },
          otpCode: { type: "string", pattern: "^\\d{6}$", example: OTP_DEMO_CODE },
        },
      },
      Transfer: {
        type: "object",
        required: ["id", "reference", "status", "createdAt", "from", "to", "amount", "fee", "total", "note", "balanceAfter"],
        properties: {
          id: { type: "string", pattern: "^trf_" },
          reference: { type: "string", pattern: "^MB\\d{10}$" },
          status: { type: "string", const: "SUCCESS" },
          createdAt: { type: "string", format: "date-time" },
          from: ref("Counterparty"),
          to: ref("Counterparty"),
          amount: { type: "integer" },
          fee: { type: "integer", description: "0 sesama MeowBank, 2500 ke FishBank" },
          total: { type: "integer" },
          note: { type: ["string", "null"] },
          balanceAfter: { type: "integer" },
        },
      },
      Transaction: {
        type: "object",
        required: ["id", "reference", "type", "amount", "description", "counterparty", "balanceAfter", "createdAt", "transferId"],
        properties: {
          id: { type: "string" },
          reference: { type: "string", pattern: "^MB\\d{10}$" },
          type: { type: "string", enum: ["credit", "debit"] },
          amount: { type: "integer", minimum: 1, description: "Selalu positif; arah dari type" },
          description: { type: "string" },
          counterparty: { oneOf: [ref("Counterparty"), { type: "null" }] },
          balanceAfter: { type: "integer" },
          createdAt: { type: "string", format: "date-time" },
          transferId: { type: ["string", "null"] },
        },
      },
      TransactionPage: {
        type: "object",
        required: ["data", "pagination", "filters"],
        properties: {
          data: { type: "array", items: ref("Transaction") },
          pagination: {
            type: "object",
            required: ["page", "pageSize", "totalItems", "totalPages"],
            properties: { page: { type: "integer" }, pageSize: { type: "integer" }, totalItems: { type: "integer" }, totalPages: { type: "integer" } },
          },
          filters: {
            type: "object",
            required: ["from", "to", "type", "q"],
            properties: {
              from: { type: ["string", "null"], format: "date" },
              to: { type: ["string", "null"], format: "date" },
              type: { enum: ["credit", "debit", null] },
              q: { type: ["string", "null"] },
            },
          },
        },
      },
      Payee: {
        type: "object",
        required: ["id", "nickname", "bankCode", "accountNumber", "ownerName"],
        properties: {
          id: { type: "string", pattern: "^pye_" },
          nickname: { type: "string", maxLength: 30 },
          bankCode: ref("BankCode"),
          accountNumber: { type: "string", pattern: "^\\d{10}$" },
          ownerName: { type: "string" },
        },
      },
      PayeeList: {
        type: "object",
        required: ["data", "limit"],
        properties: { data: { type: "array", items: ref("Payee") }, limit: { type: "integer", const: 20 } },
      },
      PayeeCreate: {
        type: "object",
        required: ["accountNumber", "nickname"],
        properties: { accountNumber: { type: "string", pattern: "^\\d{10}$" }, bankCode: { ...ref("BankCode"), default: "MEOW" }, nickname: { type: "string", maxLength: 30 } },
      },
      PayeeUpdate: { type: "object", required: ["nickname"], properties: { nickname: { type: "string", maxLength: 30 } } },
      Notification: {
        type: "object",
        required: ["id", "type", "title", "message", "createdAt", "read", "transferId"],
        properties: {
          id: { type: "string" },
          type: { type: "string", enum: ["WELCOME", "TIP", "TRANSFER_OUT"] },
          title: { type: "string" },
          message: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          read: { type: "boolean" },
          transferId: { type: ["string", "null"] },
        },
      },
      NotificationList: {
        type: "object",
        required: ["data", "unreadCount"],
        properties: { data: { type: "array", items: ref("Notification") }, unreadCount: { type: "integer", minimum: 0 } },
      },
      PracticeSettings: {
        type: "object",
        required: ["bugMode", "slowNetwork", "randomErrors"],
        properties: {
          bugMode: { type: "boolean", description: "Menyalakan bug tertanam BUG-01 sampai BUG-05" },
          slowNetwork: { type: "boolean", description: "Respons ditunda 2 sampai 5 detik" },
          randomErrors: { type: "boolean", description: "Sekitar 10% permintaan gagal 500" },
        },
      },
      PracticeSettingsView: {
        allOf: [ref("PracticeSettings"), { type: "object", required: ["activeBugs"], properties: { activeBugs: { type: "integer", minimum: 0 } } }],
      },
      ResetResponse: {
        type: "object",
        required: ["message", "seedVersion", "resetAt"],
        properties: { message: { type: "string" }, seedVersion: { type: "string" }, resetAt: { type: "string", format: "date-time" } },
      },
    },
  },
} as const;
