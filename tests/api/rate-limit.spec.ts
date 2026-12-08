import { apiLogin, bearer, expect, expectApiError, test, uniqueIp } from "../support/fixtures";

// AUD-04 / PRD 5.3. Server test memakai RATE_LIMIT_PER_MINUTE=300 (production: 60).
const LIMIT = 300;

test("rate limit per IP: 429 dengan Retry-After setelah batas", async ({ playwright, baseURL }) => {
  // Jendela 1 menit: hindari mulai tepat di akhir menit agar semua permintaan masuk jendela yang sama.
  const secondsLeft = 60 - new Date().getSeconds();
  if (secondsLeft < 15) await new Promise((r) => setTimeout(r, secondsLeft * 1000 + 500));

  const ip = uniqueIp();
  const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "X-Forwarded-For": ip } });
  const batches = Array.from({ length: LIMIT / 50 }, () => Promise.all(Array.from({ length: 50 }, () => api.get("/api/v1/tidak-ada"))));
  for (const batch of batches) {
    for (const response of await batch) expect(response.status()).toBe(404);
  }
  const blocked = await api.get("/api/v1/tidak-ada");
  const body = await expectApiError(blocked, 429, "RATE_LIMITED");
  expect(body.error.message).toContain(`maksimal ${LIMIT} per menit`);
  expect(Number(blocked.headers()["retry-after"])).toBeGreaterThan(0);
  expect(blocked.headers()["x-ratelimit-limit"]).toBe(String(LIMIT));

  // IP lain tidak terpengaruh.
  const other = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "X-Forwarded-For": uniqueIp() } });
  expect((await other.get("/api/v1/tidak-ada")).status()).toBe(404);
  await api.dispose();
  await other.dispose();
});

test("rate limit per token berlaku walau IP berganti", async ({ api, playwright, baseURL }) => {
  const secondsLeft = 60 - new Date().getSeconds();
  if (secondsLeft < 15) await new Promise((r) => setTimeout(r, secondsLeft * 1000 + 500));

  const token = await apiLogin(api, "kimi");
  let blocked = 0;
  for (let round = 0; round < LIMIT / 50 + 1; round++) {
    // Setiap putaran memakai IP baru, jadi yang membatasi adalah token.
    const ctx = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "X-Forwarded-For": uniqueIp(), ...bearer(token) } });
    const responses = await Promise.all(Array.from({ length: 50 }, () => ctx.get("/api/v1/notifications")));
    blocked += responses.filter((r) => r.status() === 429).length;
    await ctx.dispose();
  }
  // 1 permintaan /me dari apiLogin tidak dihitung (login tanpa token); total 350 permintaan bertoken, batas 300.
  expect(blocked).toBe(50);
});
