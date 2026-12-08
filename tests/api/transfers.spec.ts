import { randomUUID } from "node:crypto";

import type { APIRequestContext } from "@playwright/test";

import { apiLogin, bearer, expect, expectApiError, test, transferWithOtp } from "../support/fixtures";

const OYEN = "7701000002";

/** Nominal di atas Rp1.000.000 diselesaikan dengan OTP demo (FR-03); selain itu satu permintaan. */
async function postTransfer(api: APIRequestContext, token: string, data: unknown, key: string | null = randomUUID()) {
  const amount = (data as { amount?: unknown })?.amount;
  if (key !== null && typeof amount === "number" && amount > 1_000_000) return transferWithOtp(api, data as Record<string, unknown>, token);
  return postTransferOnce(api, token, data, key);
}

function postTransferOnce(api: APIRequestContext, token: string, data: unknown, key: string | null = randomUUID()) {
  return api.post("/api/v1/transfers", { headers: { ...bearer(token), ...(key === null ? {} : { "Idempotency-Key": key }) }, data });
}

async function balanceOf(api: APIRequestContext, token: string): Promise<number> {
  return (await (await api.get("/api/v1/me", { headers: bearer(token) })).json()).balance;
}

test.describe("GET /api/v1/accounts/{number}", () => {
  test("rekening terdaftar menampilkan nama pemilik", async ({ api }) => {
    const token = await apiLogin(api);
    const response = await api.get(`/api/v1/accounts/${OYEN}`, { headers: bearer(token) });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ accountNumber: OYEN, name: "Oyen Jingga", bankCode: "MEOW" });
  });

  test("rekening tidak terdaftar", async ({ api }) => {
    const token = await apiLogin(api);
    const body = await expectApiError(await api.get("/api/v1/accounts/7709999999", { headers: bearer(token) }), 404, "ACCOUNT_NOT_FOUND");
    expect(body.error.message).toBe("Nomor rekening tidak terdaftar.");
  });

  test("format nomor rekening salah", async ({ api }) => {
    const token = await apiLogin(api);
    const body = await expectApiError(await api.get("/api/v1/accounts/12345", { headers: bearer(token) }), 400, "VALIDATION_ERROR");
    expect(body.error.fields).toEqual({ accountNumber: "Nomor rekening harus 10 digit angka." });
  });

  test("butuh login", async ({ api }) => {
    await expectApiError(await api.get(`/api/v1/accounts/${OYEN}`), 401, "UNAUTHORIZED");
  });
});

test.describe("POST /api/v1/transfers", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("transfer berhasil memotong saldo dan muncul di mutasi", async ({ api }) => {
    const response = await postTransfer(api, token, { accountNumber: OYEN, amount: 150_000, note: "Bayar makan" });
    expect(response.status()).toBe(201);
    expect(response.headers()["idempotent-replayed"]).toBe("false");
    const transfer = await response.json();
    expect(transfer).toMatchObject({
      status: "SUCCESS",
      amount: 150_000,
      fee: 0,
      total: 150_000,
      note: "Bayar makan",
      balanceAfter: 62_350_000,
      from: { accountNumber: "7701000001", name: "Kimi Cat", bankCode: "MEOW" },
      to: { accountNumber: OYEN, name: "Oyen Jingga", bankCode: "MEOW" },
    });
    expect(transfer.reference).toMatch(/^MB\d{10}$/);
    expect(response.headers()["location"]).toBe(`/api/v1/transfers/${transfer.id}`);

    expect(await balanceOf(api, token)).toBe(62_350_000);
    const mutasi = await (await api.get("/api/v1/transactions?pageSize=1", { headers: bearer(token) })).json();
    expect(mutasi.pagination.totalItems).toBe(41);
    expect(mutasi.data[0]).toMatchObject({
      type: "debit",
      amount: 150_000,
      reference: transfer.reference,
      description: "Transfer ke Oyen Jingga - Bayar makan",
      balanceAfter: 62_350_000,
    });

    const detail = await api.get(`/api/v1/transfers/${transfer.id}`, { headers: bearer(token) });
    expect(detail.status()).toBe(200);
    expect(await detail.json()).toEqual(transfer);

    const me = await (await api.get("/api/v1/me", { headers: bearer(token) })).json();
    expect(me.dailyTransfer).toEqual({ limit: 50_000_000, used: 150_000, remaining: 49_850_000 });
  });

  test("Idempotency-Key yang sama tidak membuat transfer kedua", async ({ api }) => {
    const key = randomUUID();
    const data = { accountNumber: OYEN, amount: 20_000 };
    const first = await postTransfer(api, token, data, key);
    const second = await postTransfer(api, token, data, key);
    expect(first.status()).toBe(201);
    expect(second.status()).toBe(200);
    expect(second.headers()["idempotent-replayed"]).toBe("true");
    expect((await second.json()).id).toBe((await first.json()).id);
    expect(await balanceOf(api, token)).toBe(62_480_000);
  });

  test("Idempotency-Key dipakai ulang dengan data berbeda", async ({ api }) => {
    const key = randomUUID();
    await postTransfer(api, token, { accountNumber: OYEN, amount: 20_000 }, key);
    await expectApiError(await postTransfer(api, token, { accountNumber: OYEN, amount: 30_000 }, key), 409, "IDEMPOTENCY_KEY_REUSED");
  });

  test("tanpa Idempotency-Key ditolak", async ({ api }) => {
    await expectApiError(await postTransfer(api, token, { accountNumber: OYEN, amount: 20_000 }, null), 400, "IDEMPOTENCY_KEY_REQUIRED");
    expect(await balanceOf(api, token)).toBe(62_500_000);
  });

  test("validasi per field", async ({ api }) => {
    const empty = await expectApiError(await postTransfer(api, token, {}), 400, "VALIDATION_ERROR");
    expect(empty.error.fields).toEqual({ accountNumber: "Nomor rekening wajib diisi.", amount: "Nominal wajib diisi." });

    const wrong = await expectApiError(
      await postTransfer(api, token, { accountNumber: "77-01", amount: 10_000.5, note: "x".repeat(51) }),
      400,
      "VALIDATION_ERROR",
    );
    expect(wrong.error.fields).toEqual({
      accountNumber: "Nomor rekening harus 10 digit angka.",
      amount: "Nominal harus berupa angka bulat.",
      note: "Berita maksimal 50 karakter.",
    });

    const text = await expectApiError(await postTransfer(api, token, { accountNumber: OYEN, amount: "50000" }), 400, "VALIDATION_ERROR");
    expect(text.error.fields).toEqual({ amount: "Nominal harus berupa angka bulat." });
  });

  test("berita tepat 50 karakter diterima", async ({ api }) => {
    const response = await postTransfer(api, token, { accountNumber: OYEN, amount: 10_000, note: "x".repeat(50) });
    expect(response.status()).toBe(201);
  });

  const boundaries: [number, number, string | null][] = [
    [9_999, 422, "AMOUNT_TOO_SMALL"],
    [10_000, 201, null],
    [25_000_000, 201, null],
    [25_000_001, 422, "AMOUNT_TOO_LARGE"],
    [0, 400, "VALIDATION_ERROR"],
    [-10_000, 400, "VALIDATION_ERROR"],
  ];
  for (const [amount, status, code] of boundaries) {
    test(`batas nominal ${amount}`, async ({ api }) => {
      const response = await postTransfer(api, token, { accountNumber: OYEN, amount });
      if (code) {
        const body = await expectApiError(response, status, code);
        expect(Object.keys(body.error.fields ?? {})).toEqual(["amount"]);
      } else {
        expect(response.status()).toBe(status);
      }
    });
  }

  test("batas harian Rp50.000.000", async ({ api }) => {
    expect((await postTransfer(api, token, { accountNumber: OYEN, amount: 25_000_000 })).status()).toBe(201);
    expect((await postTransfer(api, token, { accountNumber: OYEN, amount: 25_000_000 })).status()).toBe(201);
    const body = await expectApiError(await postTransfer(api, token, { accountNumber: OYEN, amount: 10_000 }), 422, "DAILY_LIMIT_EXCEEDED");
    expect(body.error.message).toBe("Melebihi batas transfer harian Rp50.000.000.");
    expect(await balanceOf(api, token)).toBe(12_500_000);
  });

  test("saldo tidak cukup (oyen)", async ({ api }) => {
    const oyen = await apiLogin(api, "oyen");
    const body = await expectApiError(await postTransfer(api, oyen, { accountNumber: "7701000001", amount: 30_000 }), 422, "INSUFFICIENT_BALANCE");
    expect(body.error.message).toBe("Saldo tidak cukup.");
    // Tepat sebesar saldo masih boleh.
    expect((await postTransfer(api, oyen, { accountNumber: "7701000001", amount: 25_000 })).status()).toBe(201);
    expect(await balanceOf(api, oyen)).toBe(0);
  });

  test("tidak bisa ke rekening sendiri", async ({ api }) => {
    await expectApiError(await postTransfer(api, token, { accountNumber: "7701000001", amount: 10_000 }), 422, "SAME_ACCOUNT");
  });

  test("rekening tujuan tidak terdaftar", async ({ api }) => {
    const body = await expectApiError(await postTransfer(api, token, { accountNumber: "7709999999", amount: 10_000 }), 422, "ACCOUNT_NOT_FOUND");
    expect(body.error.fields).toEqual({ accountNumber: "Nomor rekening tidak terdaftar." });
  });

  test("transfer dari sesi lain tidak terlihat", async ({ api }) => {
    const transfer = await (await postTransfer(api, token, { accountNumber: OYEN, amount: 10_000 })).json();
    const other = await apiLogin(api, "kimi");
    await expectApiError(await api.get(`/api/v1/transfers/${transfer.id}`, { headers: bearer(other) }), 404, "TRANSFER_NOT_FOUND");
    expect(await balanceOf(api, other)).toBe(62_500_000);
  });

  test("reset mengembalikan saldo dan menghapus transfer", async ({ api }) => {
    const transfer = await (await postTransfer(api, token, { accountNumber: OYEN, amount: 500_000 })).json();
    await api.post("/api/v1/sandbox/reset", { headers: bearer(token) });
    expect(await balanceOf(api, token)).toBe(62_500_000);
    await expectApiError(await api.get(`/api/v1/transfers/${transfer.id}`, { headers: bearer(token) }), 404, "TRANSFER_NOT_FOUND");
    const mutasi = await (await api.get("/api/v1/transactions", { headers: bearer(token) })).json();
    expect(mutasi.pagination.totalItems).toBe(40);
  });
});
