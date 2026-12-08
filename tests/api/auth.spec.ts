import { apiLogin, bearer, expect, expectApiError, PASSWORD, test } from "../support/fixtures";

test.describe("POST /api/v1/auth/login", () => {
  test("akun kimi berhasil masuk dan mendapat token Bearer", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: PASSWORD } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ tokenType: "Bearer", expiresIn: 1800, user: { username: "kimi", name: "Kimi Cat" } });
    expect(body.token).toEqual(expect.any(String));
    expect(response.headers()["cache-control"]).toContain("no-store");
  });

  test("username tidak peka huruf besar dan spasi di tepi", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "  KIMI ", password: PASSWORD } });
    expect(response.status()).toBe(200);
  });

  test("username dan password kosong ditolak dengan error per field", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "", password: "" } });
    const body = await expectApiError(response, 400, "VALIDATION_ERROR");
    expect(body.error.fields).toEqual({ username: "Username wajib diisi.", password: "Password wajib diisi." });
  });

  test("hanya password kosong", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "kimi" } });
    const body = await expectApiError(response, 400, "VALIDATION_ERROR");
    expect(body.error.fields).toEqual({ password: "Password wajib diisi." });
  });

  test("body bukan JSON ditolak", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: Buffer.from("{bukan json"), headers: { "Content-Type": "application/json" } });
    await expectApiError(response, 400, "INVALID_JSON");
  });

  test("password salah", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
    const body = await expectApiError(response, 401, "INVALID_CREDENTIALS");
    expect(body.error.message).toBe("Username atau password salah.");
  });

  test("username tidak dikenal", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "garfield", password: PASSWORD } });
    await expectApiError(response, 401, "INVALID_CREDENTIALS");
  });

  test("domino selalu ditolak: Akun terkunci", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "domino", password: PASSWORD } });
    const body = await expectApiError(response, 403, "ACCOUNT_LOCKED");
    expect(body.error.message).toBe("Akun terkunci.");
  });

  test("mochi butuh OTP: belum mendapat token, mendapat otpToken", async ({ api }) => {
    const response = await api.post("/api/v1/auth/login", { data: { username: "mochi", password: PASSWORD } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ otpRequired: true, expiresIn: 60, otpToken: expect.stringMatching(/^otp_/) });
    expect(body.message).toContain("123456");
    expect(body.token).toBeUndefined();
  });

  test("mendung merespons sekitar 3 detik", async ({ api }) => {
    const started = Date.now();
    const token = await apiLogin(api, "mendung");
    expect(Date.now() - started).toBeGreaterThanOrEqual(2900);

    const meStarted = Date.now();
    const me = await api.get("/api/v1/me", { headers: bearer(token) });
    expect(me.status()).toBe(200);
    expect(Date.now() - meStarted).toBeGreaterThanOrEqual(2900);
  });
});

test.describe("Kunci login setelah 3 kali password salah", () => {
  test("percobaan ke-3 mengunci 5 menit, password benar pun ditolak", async ({ api }) => {
    for (let i = 0; i < 2; i++) {
      const r = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
      await expectApiError(r, 401, "INVALID_CREDENTIALS");
    }
    const third = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
    await expectApiError(third, 403, "LOGIN_TEMPORARILY_LOCKED");
    expect(Number(third.headers()["retry-after"])).toBe(300);

    const correct = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: PASSWORD } });
    await expectApiError(correct, 403, "LOGIN_TEMPORARILY_LOCKED");
    expect(Number(correct.headers()["retry-after"])).toBeGreaterThan(0);

    // Akun lain dari klien yang sama tidak ikut terkunci.
    await apiLogin(api, "oyen");
  });

  test("kunci hanya berlaku untuk klien (sesi) yang salah memasukkan password", async ({ api, playwright, baseURL }) => {
    for (let i = 0; i < 3; i++) await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });

    const other = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "X-Client-Id": `lain-${Date.now()}` } });
    await apiLogin(other, "kimi");
    await other.dispose();
  });

  test("login berhasil mengosongkan hitungan password salah", async ({ api }) => {
    for (let i = 0; i < 2; i++) await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
    await apiLogin(api, "kimi");
    for (let i = 0; i < 2; i++) {
      const r = await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
      await expectApiError(r, 401, "INVALID_CREDENTIALS");
    }
  });

  test("kunci terbuka setelah 5 menit", async ({ api }) => {
    for (let i = 0; i < 3; i++) await api.post("/api/v1/auth/login", { data: { username: "kimi", password: "salah" } });
    // Hook test memajukan waktu kunci tanpa menunggu 5 menit.
    const hook = await api.post("/api/test-hooks", { data: { action: "expire-login-lock", username: "kimi" } });
    expect(hook.status()).toBe(200);
    await apiLogin(api, "kimi");
  });
});

test.describe("POST /api/v1/auth/logout", () => {
  test("keluar menghapus sesi: token tidak berlaku lagi", async ({ api }) => {
    const token = await apiLogin(api);
    const response = await api.post("/api/v1/auth/logout", { headers: bearer(token) });
    expect(response.status()).toBe(204);
    expect(await response.text()).toBe("");

    await expectApiError(await api.get("/api/v1/me", { headers: bearer(token) }), 401, "UNAUTHORIZED");
    await expectApiError(await api.post("/api/v1/auth/logout", { headers: bearer(token) }), 401, "UNAUTHORIZED");
  });

  test("tanpa token", async ({ api }) => {
    await expectApiError(await api.post("/api/v1/auth/logout"), 401, "UNAUTHORIZED");
  });
});
