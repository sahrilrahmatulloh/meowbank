import { randomUUID } from "node:crypto";

import type { APIRequestContext } from "@playwright/test";

import { apiLogin, bearer, expect, expectApiError, setPracticeMode, test } from "../support/fixtures";

const wibDaysAgo = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86_400_000).toISOString().slice(0, 10);

function transfer(api: APIRequestContext, token: string, data: unknown) {
  return api.post("/api/v1/transfers", { headers: { ...bearer(token), "Idempotency-Key": randomUUID() }, data });
}

test.describe("Mode Latihan /api/v1/sandbox/settings", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("bawaan semua mati, bisa diubah, dan direset", async ({ api }) => {
    expect(await (await api.get("/api/v1/sandbox/settings", { headers: bearer(token) })).json()).toEqual({
      bugMode: false,
      slowNetwork: false,
      randomErrors: false,
      activeBugs: 0,
    });
    const put = await api.put("/api/v1/sandbox/settings", { headers: bearer(token), data: { bugMode: true, slowNetwork: false, randomErrors: false } });
    expect(await put.json()).toMatchObject({ bugMode: true, activeBugs: 5 });
    await api.post("/api/v1/sandbox/reset", { headers: bearer(token) });
    expect((await (await api.get("/api/v1/sandbox/settings", { headers: bearer(token) })).json()).bugMode).toBe(false);
  });

  test("validasi: semua field wajib boolean", async ({ api }) => {
    const body = await expectApiError(
      await api.put("/api/v1/sandbox/settings", { headers: bearer(token), data: { bugMode: "ya" } }),
      400,
      "VALIDATION_ERROR",
    );
    expect(Object.keys(body.error.fields ?? {}).sort()).toEqual(["bugMode", "randomErrors", "slowNetwork"]);
  });

  test("sandbox lain tidak terpengaruh", async ({ api }) => {
    await setPracticeMode(api, token, { bugMode: true });
    const other = await apiLogin(api, "kimi");
    expect((await (await api.get("/api/v1/sandbox/settings", { headers: bearer(other) })).json()).bugMode).toBe(false);
  });

  test("jaringan lambat menunda respons 2 sampai 5 detik", async ({ api }) => {
    await setPracticeMode(api, token, { slowNetwork: true });
    const started = Date.now();
    expect((await api.get("/api/v1/me", { headers: bearer(token) })).status()).toBe(200);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(6000);
    // Endpoint pengaturan tidak ikut lambat.
    const quick = Date.now();
    await api.get("/api/v1/sandbox/settings", { headers: bearer(token) });
    expect(Date.now() - quick).toBeLessThan(1500);
  });

  test("error acak: sebagian permintaan gagal 500 dengan format seragam", async ({ api }) => {
    await setPracticeMode(api, token, { randomErrors: true });
    const statuses: number[] = [];
    for (let i = 0; i < 80; i++) {
      const response = await api.get("/api/v1/me", { headers: bearer(token) });
      statuses.push(response.status());
      if (response.status() === 500) {
        const body = await response.json();
        expect(body.error.code).toBe("INTERNAL_ERROR");
        expect(body.error.message).toContain("error acak");
      }
    }
    expect(statuses.filter((s) => s === 500).length).toBeGreaterThan(0);
    expect(statuses.filter((s) => s === 200).length).toBeGreaterThan(40);
  });
});

test.describe("Bug yang ditanam: muncul hanya saat mode bug aktif", () => {
  let token: string;
  test.beforeEach(async ({ api }) => {
    token = await apiLogin(api, "kimi");
  });

  test("BUG-01", async ({ api }) => {
    const query = `/api/v1/transactions?from=${wibDaysAgo(10)}&to=${wibDaysAgo(10)}`;
    const normal = await (await api.get(query, { headers: bearer(token) })).json();
    expect(normal.pagination.totalItems).toBe(1);
    await setPracticeMode(api, token, { bugMode: true });
    const buggy = await (await api.get(query, { headers: bearer(token) })).json();
    expect(buggy.pagination.totalItems).toBe(0);
  });

  test("BUG-02", async ({ api }) => {
    await setPracticeMode(api, token, { bugMode: true });
    const response = await api.post("/api/v1/payees", { headers: bearer(token), data: { accountNumber: "7701000006", nickname: "   " } });
    expect(response.status()).toBe(201);
  });

  test("BUG-03", async ({ api }) => {
    await setPracticeMode(api, token, { bugMode: true });
    await expectApiError(await transfer(api, token, { accountNumber: "7701000002", amount: 10_000 }), 422, "AMOUNT_TOO_SMALL");
    await setPracticeMode(api, token, { bugMode: false });
    expect((await transfer(api, token, { accountNumber: "7701000002", amount: 10_000 })).status()).toBe(201);
  });

  test("BUG-04", async ({ api }) => {
    await transfer(api, token, { accountNumber: "7701000002", amount: 10_000 });
    const normal = await (await api.get("/api/v1/transactions", { headers: bearer(token) })).json();
    expect(normal.pagination).toMatchObject({ totalItems: 41, totalPages: 5 });
    await setPracticeMode(api, token, { bugMode: true });
    const buggy = await (await api.get("/api/v1/transactions", { headers: bearer(token) })).json();
    expect(buggy.pagination).toMatchObject({ totalItems: 41, totalPages: 4 });
  });

  test("BUG-05", async ({ api }) => {
    await setPracticeMode(api, token, { bugMode: true });
    const response = await transfer(api, token, { accountNumber: "7701000002", amount: 20_000, note: "x".repeat(60) });
    expect(response.status()).toBe(201);
    expect((await response.json()).note).toHaveLength(50);
  });
});
