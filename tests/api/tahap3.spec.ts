import { randomUUID } from "node:crypto";

import type { APIRequestContext } from "@playwright/test";

import { apiLogin, bearer, expect, expectApiError, PASSWORD, test } from "../support/fixtures";

function transfer(api: APIRequestContext, token: string, data: Record<string, unknown>, key = randomUUID()) {
  return api.post("/api/v1/transfers", { headers: { ...bearer(token), "Idempotency-Key": key }, data });
}

async function balanceOf(api: APIRequestContext, token: string): Promise<number> {
  return (await (await api.get("/api/v1/me", { headers: bearer(token) })).json()).balance;
}

async function startMochiLogin(api: APIRequestContext): Promise<string> {
  const response = await api.post("/api/v1/auth/login", { data: { username: "mochi", password: PASSWORD } });
  return (await response.json()).otpToken;
}

test.describe("OTP login (FR-03)", () => {
  test("kode benar membuat sesi", async ({ api }) => {
    const otpToken = await startMochiLogin(api);
    const response = await api.post("/api/v1/auth/otp", { data: { otpToken, code: "123456" } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ tokenType: "Bearer", user: { username: "mochi", name: "Mochi Putih" } });
    expect((await api.get("/api/v1/me", { headers: bearer(body.token) })).status()).toBe(200);
    // Sekali pakai.
    await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "123456" } }), 404, "OTP_NOT_FOUND");
  });

  test("kode salah: sisa percobaan, lalu dibatalkan setelah 3 kali", async ({ api }) => {
    const otpToken = await startMochiLogin(api);
    const first = await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "000000" } }), 401, "OTP_INVALID");
    expect(first.error.message).toBe("Kode OTP salah. Sisa 2 percobaan.");
    await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "111111" } }), 401, "OTP_INVALID");
    const third = await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "222222" } }), 403, "OTP_ATTEMPTS_EXCEEDED");
    expect(third.error.message).toContain("dibatalkan");
    // Kode benar pun tidak berlaku lagi: harus mulai dari login.
    await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "123456" } }), 404, "OTP_NOT_FOUND");
  });

  test("validasi kode", async ({ api }) => {
    const otpToken = await startMochiLogin(api);
    const empty = await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken } }), 400, "VALIDATION_ERROR");
    expect(empty.error.fields).toEqual({ code: "Kode OTP wajib diisi." });
    const short = await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "12a" } }), 400, "VALIDATION_ERROR");
    expect(short.error.fields).toEqual({ code: "Kode OTP harus 6 digit angka." });
    await expectApiError(await api.post("/api/v1/auth/otp", { data: { code: "123456" } }), 400, "VALIDATION_ERROR");
  });

  test("kedaluwarsa setelah 60 detik, lalu kirim ulang", async ({ api }) => {
    const otpToken = await startMochiLogin(api);
    expect((await api.post("/api/test-hooks", { data: { action: "expire-otp", otpToken } })).status()).toBe(200);
    await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken, code: "123456" } }), 401, "OTP_EXPIRED");

    const resent = await api.post("/api/v1/auth/otp/resend", { data: { otpToken } });
    expect(resent.status()).toBe(200);
    expect(await resent.json()).toMatchObject({ otpToken, expiresIn: 60 });
    expect((await api.post("/api/v1/auth/otp", { data: { otpToken, code: "123456" } })).status()).toBe(200);
  });

  test("otpToken tidak dikenal", async ({ api }) => {
    await expectApiError(await api.post("/api/v1/auth/otp", { data: { otpToken: "otp_ngawur", code: "123456" } }), 404, "OTP_NOT_FOUND");
    await expectApiError(await api.post("/api/v1/auth/otp/resend", { data: { otpToken: "otp_ngawur" } }), 404, "OTP_NOT_FOUND");
  });
});

test.describe("OTP transfer di atas Rp1.000.000 (FR-03)", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("tepat Rp1.000.000 tidak butuh OTP", async ({ api }) => {
    expect((await transfer(api, token, { accountNumber: "7701000002", amount: 1_000_000 })).status()).toBe(201);
  });

  test("dua langkah: 202 dengan otpToken, lalu 201 setelah kode benar", async ({ api }) => {
    const key = randomUUID();
    const data = { accountNumber: "7701000002", amount: 2_000_000, note: "Sewa" };
    const first = await transfer(api, token, data, key);
    expect(first.status()).toBe(202);
    const challenge = await first.json();
    expect(challenge).toMatchObject({ otpRequired: true, expiresIn: 60, otpToken: expect.stringMatching(/^otp_/) });
    // Belum ada yang berubah.
    expect(await balanceOf(api, token)).toBe(62_500_000);

    const second = await transfer(api, token, { ...data, otpToken: challenge.otpToken, otpCode: "123456" }, key);
    expect(second.status()).toBe(201);
    expect((await second.json()).amount).toBe(2_000_000);
    expect(await balanceOf(api, token)).toBe(60_500_000);

    // Kirim ulang langkah kedua dengan kunci sama: replay, tidak memotong lagi.
    const replay = await transfer(api, token, { ...data, otpToken: challenge.otpToken, otpCode: "123456" }, key);
    expect(replay.status()).toBe(200);
    expect(await balanceOf(api, token)).toBe(60_500_000);
  });

  test("kode salah 3 kali membatalkan; OTP terikat ke data transfer", async ({ api }) => {
    const data = { accountNumber: "7701000002", amount: 2_000_000 };
    const { otpToken } = await (await transfer(api, token, data)).json();

    const mismatch = await expectApiError(
      await transfer(api, token, { ...data, amount: 3_000_000, otpToken, otpCode: "123456" }),
      422,
      "OTP_MISMATCH",
    );
    expect(mismatch.error.message).toContain("berbeda");

    const wrong = await expectApiError(await transfer(api, token, { ...data, otpToken, otpCode: "000000" }), 422, "OTP_INVALID");
    expect(wrong.error.fields).toEqual({ code: "Kode OTP salah. Sisa 2 percobaan." });
    await expectApiError(await transfer(api, token, { ...data, otpToken, otpCode: "000000" }), 422, "OTP_INVALID");
    await expectApiError(await transfer(api, token, { ...data, otpToken, otpCode: "000000" }), 422, "OTP_ATTEMPTS_EXCEEDED");
    await expectApiError(await transfer(api, token, { ...data, otpToken, otpCode: "123456" }), 404, "OTP_NOT_FOUND");
    expect(await balanceOf(api, token)).toBe(62_500_000);
  });

  test("aturan dicek sebelum OTP diminta", async ({ api }) => {
    const oyen = await apiLogin(api, "oyen");
    await expectApiError(await transfer(api, oyen, { accountNumber: "7701000001", amount: 2_000_000 }), 422, "INSUFFICIENT_BALANCE");
  });

  test("OTP sesi lain tidak berlaku", async ({ api }) => {
    const data = { accountNumber: "7701000002", amount: 2_000_000 };
    const { otpToken } = await (await transfer(api, token, data)).json();
    const other = await apiLogin(api, "kimi");
    await expectApiError(await transfer(api, other, { ...data, otpToken, otpCode: "123456" }), 404, "OTP_NOT_FOUND");
  });

  test("otpCode tanpa otpToken ditolak", async ({ api }) => {
    const body = await expectApiError(
      await transfer(api, token, { accountNumber: "7701000002", amount: 2_000_000, otpCode: "123456" }),
      400,
      "VALIDATION_ERROR",
    );
    expect(Object.keys(body.error.fields ?? {})).toContain("otpToken");
  });
});

test.describe("Transfer ke FishBank", () => {
  test("biaya Rp2.500, dua baris mutasi dengan referensi sama", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    const response = await transfer(api, token, { bankCode: "FISH", accountNumber: "8802000001", amount: 100_000, note: "Ikan" });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body).toMatchObject({ amount: 100_000, fee: 2_500, total: 102_500, to: { bankCode: "FISH", name: "Nemo Badut" } });
    expect(await balanceOf(api, token)).toBe(62_500_000 - 102_500);

    const { data } = await (await api.get("/api/v1/transactions?pageSize=2", { headers: bearer(token) })).json();
    expect(data.map((t: { description: string }) => t.description)).toEqual(["Biaya transfer ke FishBank", "Transfer ke Nemo Badut (FishBank) - Ikan"]);
    expect(data.map((t: { amount: number }) => t.amount)).toEqual([2_500, 100_000]);
    expect(data[0].reference).toBe(data[1].reference);
    expect(data[0].balanceAfter).toBe(62_500_000 - 102_500);
    expect(data[1].balanceAfter).toBe(62_500_000 - 100_000);
  });

  test("saldo harus cukup untuk nominal + biaya", async ({ api }) => {
    const oyen = await apiLogin(api, "oyen");
    // Saldo Rp25.000: Rp23.000 + biaya Rp2.500 = Rp25.500.
    await expectApiError(await transfer(api, oyen, { bankCode: "FISH", accountNumber: "8802000001", amount: 23_000 }), 422, "INSUFFICIENT_BALANCE");
    expect((await transfer(api, oyen, { bankCode: "FISH", accountNumber: "8802000001", amount: 22_500 })).status()).toBe(201);
    expect(await balanceOf(api, oyen)).toBe(0);
  });

  test("rekening FishBank tidak terdaftar dan bank tidak valid", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    await expectApiError(await transfer(api, token, { bankCode: "FISH", accountNumber: "7701000002", amount: 10_000 }), 422, "ACCOUNT_NOT_FOUND");
    const body = await expectApiError(await transfer(api, token, { bankCode: "CAT", accountNumber: "7701000002", amount: 10_000 }), 400, "VALIDATION_ERROR");
    expect(body.error.fields).toEqual({ bankCode: "Bank harus MEOW (MeowBank) atau FISH (FishBank)." });
  });
});

test.describe("Mutasi: CSV, detail, dan pencarian referensi", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("unduh CSV sesuai filter", async ({ api }) => {
    const response = await api.get("/api/v1/transactions/export?type=credit", { headers: bearer(token) });
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(response.headers()["content-disposition"]).toMatch(/attachment; filename="mutasi-7701000001-semua\.csv"/);
    const text = await response.text();
    expect(text.charCodeAt(0)).toBe(0xfeff);
    const lines = text.slice(1).trim().split("\r\n");
    expect(lines[0]).toBe("Tanggal (WIB),Keterangan,Jenis,Nominal,Saldo Akhir,Referensi");
    const credits = (await (await api.get("/api/v1/transactions?type=credit&pageSize=50", { headers: bearer(token) })).json()).pagination.totalItems;
    expect(lines).toHaveLength(credits + 1);
    expect(lines.slice(1).every((line) => line.includes(",Masuk,"))).toBe(true);
    expect(lines[1]).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2},/);
  });

  test("CSV semua transaksi tanpa pagination, dan filter tidak valid tetap 400", async ({ api }) => {
    const text = await (await api.get("/api/v1/transactions/export", { headers: bearer(token) })).text();
    expect(text.trim().split("\r\n")).toHaveLength(41);
    await expectApiError(await api.get("/api/v1/transactions/export?type=semua", { headers: bearer(token) }), 400, "VALIDATION_ERROR");
  });

  test("detail transaksi dan pencarian nomor referensi", async ({ api }) => {
    const { data } = await (await api.get("/api/v1/transactions?pageSize=1", { headers: bearer(token) })).json();
    const detail = await api.get(`/api/v1/transactions/${data[0].id}`, { headers: bearer(token) });
    expect(await detail.json()).toEqual(data[0]);
    await expectApiError(await api.get("/api/v1/transactions/trx_tidak-ada", { headers: bearer(token) }), 404, "TRANSACTION_NOT_FOUND");

    const byRef = await (await api.get(`/api/v1/transactions?q=${data[0].reference.toLowerCase()}`, { headers: bearer(token) })).json();
    expect(byRef.data.map((t: { id: string }) => t.id)).toEqual([data[0].id]);
  });
});

test("bukti transfer PDF", async ({ api }) => {
  const token = await apiLogin(api, "kimi");
  const created = await (await transfer(api, token, { accountNumber: "7701000002", amount: 50_000 })).json();
  const response = await api.get(`/api/v1/transfers/${created.id}/receipt`, { headers: bearer(token) });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["content-disposition"]).toBe(`attachment; filename="bukti-transfer-${created.reference}.pdf"`);
  const bytes = await response.body();
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(bytes.length).toBeGreaterThan(2000);
  await expectApiError(await api.get("/api/v1/transfers/trf_tidak-ada/receipt", { headers: bearer(token) }), 404, "TRANSFER_NOT_FOUND");
});
