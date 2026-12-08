import { apiLogin, bearer, expect, expectApiError, test } from "../support/fixtures";

test.describe("POST /api/v1/sandbox/reset", () => {
  test("mengembalikan data awal", async ({ api }) => {
    const token = await apiLogin(api);
    const response = await api.post("/api/v1/sandbox/reset", { headers: bearer(token) });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ message: "Data sandbox sudah dikembalikan ke kondisi awal.", seedVersion: "1.0.0" });
    expect(Number.isNaN(Date.parse(body.resetAt))).toBe(false);

    const me = await (await api.get("/api/v1/me", { headers: bearer(token) })).json();
    expect(me.balance).toBe(12_500_000);
  });

  test("butuh login", async ({ api }) => {
    await expectApiError(await api.post("/api/v1/sandbox/reset"), 401, "UNAUTHORIZED");
  });

  test("membuka kunci login di klien yang sama", async ({ api }) => {
    for (let i = 0; i < 3; i++) await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
    await expectApiError(
      await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "meow123" } }),
      403,
      "LOGIN_TEMPORARILY_LOCKED",
    );

    const oyen = await apiLogin(api, "oyen");
    expect((await api.post("/api/v1/sandbox/reset", { headers: bearer(oyen) })).status()).toBe(200);
    await apiLogin(api, "kimi");
  });
});

test("hook test tidak menerima aksi yang tidak dikenal", async ({ api }) => {
  await expectApiError(await api.post("/api/test-hooks", { data: { action: "apa-saja" } }), 404, "NOT_FOUND");
});
