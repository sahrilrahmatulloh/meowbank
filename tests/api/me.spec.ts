import { apiLogin, bearer, expect, expectApiError, test } from "../support/fixtures";

test.describe("GET /api/v1/me", () => {
  test("mengembalikan profil, saldo, dan info sandbox", async ({ api }) => {
    const token = await apiLogin(api, "kimi");
    const response = await api.get("/api/v1/me", { headers: bearer(token) });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      username: "kimi",
      name: "Kimi Cat",
      accountNumber: "7701000001",
      email: "kimi@meowbank.test",
      phone: "081200000001",
      balance: 62_500_000,
      sandbox: { seedVersion: "1.2.0" },
    });
    expect(body.sandbox.id).toMatch(/^sbx_/);
    // Sandbox berlaku 24 jam sejak aktivitas terakhir.
    const hoursLeft = (Date.parse(body.sandbox.expiresAt) - Date.now()) / 3_600_000;
    expect(hoursLeft).toBeGreaterThan(23.9);
    expect(hoursLeft).toBeLessThanOrEqual(24);
  });

  test("oyen punya saldo kecil", async ({ api }) => {
    const token = await apiLogin(api, "oyen");
    const body = await (await api.get("/api/v1/me", { headers: bearer(token) })).json();
    expect(body.balance).toBe(25_000);
  });

  test("tanpa token ditolak", async ({ api }) => {
    await expectApiError(await api.get("/api/v1/me"), 401, "UNAUTHORIZED");
  });

  test("token salah atau header salah format ditolak", async ({ api }) => {
    await expectApiError(await api.get("/api/v1/me", { headers: bearer("token-ngawur") }), 401, "UNAUTHORIZED");
    await expectApiError(await api.get("/api/v1/me", { headers: { Authorization: "Basic abc" } }), 401, "UNAUTHORIZED");
  });

  test("sesi berakhir setelah 30 menit tanpa aktivitas", async ({ api }) => {
    const token = await apiLogin(api);
    const hook = await api.post("/api/test-hooks", { data: { action: "expire-session" }, headers: bearer(token) });
    expect(hook.status()).toBe(200);
    await expectApiError(await api.get("/api/v1/me", { headers: bearer(token) }), 401, "SESSION_EXPIRED");
    // Tetap berakhir, tidak hidup lagi.
    await expectApiError(await api.get("/api/v1/me", { headers: bearer(token) }), 401, "SESSION_EXPIRED");
  });

  test("setiap login mendapat sandbox sendiri", async ({ api }) => {
    const a = await apiLogin(api, "kimi");
    const b = await apiLogin(api, "kimi");
    expect(a).not.toBe(b);
    const meA = await (await api.get("/api/v1/me", { headers: bearer(a) })).json();
    const meB = await (await api.get("/api/v1/me", { headers: bearer(b) })).json();
    expect(meA.sandbox.id).not.toBe(meB.sandbox.id);

    // Keluar dari sesi A tidak memengaruhi sesi B.
    await api.post("/api/v1/auth/logout", { headers: bearer(a) });
    expect((await api.get("/api/v1/me", { headers: bearer(b) })).status()).toBe(200);
  });
});

test("endpoint tidak dikenal menjawab 404 dengan format error seragam", async ({ api }) => {
  await expectApiError(await api.get("/api/v1/tidak-ada"), 404, "NOT_FOUND");
  await expectApiError(await api.post("/api/v1/tidak-ada/xyz"), 404, "NOT_FOUND");
});

test("method yang tidak didukung menjawab 405 dengan format error seragam", async ({ api }) => {
  const response = await api.delete("/api/v1/me");
  await expectApiError(response, 405, "METHOD_NOT_ALLOWED");
  expect(response.headers()["allow"]).toBe("GET");
  await expectApiError(await api.post("/api/v1/transfers/trf_x"), 405, "METHOD_NOT_ALLOWED");
});
