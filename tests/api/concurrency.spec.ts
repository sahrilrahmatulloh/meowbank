import { randomUUID } from "node:crypto";

import type { APIRequestContext } from "@playwright/test";

import { apiLogin, bearer, expect, test } from "../support/fixtures";

// AUD-01, AUD-02, AUD-03: permintaan bersamaan tidak boleh saling menimpa data sandbox.
// Server test memakai jeda buatan pada penyimpanan (SANDBOX_STORE_LATENCY_MS) agar race condition bisa muncul.

function transfer(api: APIRequestContext, token: string, key = randomUUID(), amount = 10_000) {
  return api.post("/api/v1/transfers", {
    headers: { ...bearer(token), "Idempotency-Key": key },
    data: { accountNumber: "7701000002", amount },
  });
}

test.describe("Permintaan bersamaan", () => {
  test("10 transfer paralel: semua tercatat, saldo tepat", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    const results = await Promise.all(Array.from({ length: 10 }, () => transfer(api, token)));
    expect(results.map((r) => r.status())).toEqual(Array(10).fill(201));

    const me = await (await api.get("/api/v1/me", { headers: bearer(token) })).json();
    expect(me.balance).toBe(62_500_000 - 10 * 10_000);
    const mutasi = await (await api.get("/api/v1/transactions?pageSize=1", { headers: bearer(token) })).json();
    expect(mutasi.pagination.totalItems).toBe(50);
    const references = new Set(await Promise.all(results.map(async (r) => (await r.json()).reference)));
    expect(references.size).toBe(10);
  });

  test("Idempotency-Key sama dikirim paralel: hanya satu transfer", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    const key = randomUUID();
    const results = await Promise.all([transfer(api, token, key), transfer(api, token, key), transfer(api, token, key)]);
    const statuses = results.map((r) => r.status()).sort();
    expect(statuses).toEqual([200, 200, 201]);
    const ids = new Set(await Promise.all(results.map(async (r) => (await r.json()).id)));
    expect(ids.size).toBe(1);
    expect((await (await api.get("/api/v1/me", { headers: bearer(token) })).json()).balance).toBe(62_490_000);
  });

  test("transfer paralel tidak bisa melewati saldo", async ({ api }) => {
    // oyen: saldo Rp25.000, cukup untuk dua transfer Rp10.000 saja.
    const token = await apiLogin(api, "oyen");
    const send = () =>
      api.post("/api/v1/transfers", {
        headers: { ...bearer(token), "Idempotency-Key": randomUUID() },
        data: { accountNumber: "7701000001", amount: 10_000 },
      });
    const results = await Promise.all(Array.from({ length: 5 }, send));
    const statuses = results.map((r) => r.status());
    expect(statuses.filter((s) => s === 201)).toHaveLength(2);
    expect(statuses.filter((s) => s === 422)).toHaveLength(3);
    expect((await (await api.get("/api/v1/me", { headers: bearer(token) })).json()).balance).toBe(5_000);
  });

  test("perubahan tidak hilang oleh permintaan baca yang bersamaan", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    const [created] = await Promise.all([
      api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "Belang" } }),
      ...Array.from({ length: 8 }, () => api.get("/api/v1/me", { headers: bearer(token) })),
    ]);
    expect(created.status()).toBe(201);
    const payees = await (await api.get("/api/v1/payees", { headers: bearer(token) })).json();
    expect(payees.data.map((p: { nickname: string }) => p.nickname)).toContain("Belang");
  });

  test("tambah penerima paralel: semua tersimpan", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    const results = await Promise.all(
      [6, 7, 8, 9, 10].map((i) =>
        api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: `77010000${String(i).padStart(2, "0")}`, nickname: `P${i}` } }),
      ),
    );
    expect(results.map((r) => r.status())).toEqual(Array(5).fill(201));
    const payees = await (await api.get("/api/v1/payees", { headers: bearer(token) })).json();
    expect(payees.data).toHaveLength(8);
  });
});
