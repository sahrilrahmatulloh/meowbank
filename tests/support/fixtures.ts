import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "meow123";

/** IP palsu yang unik, agar rate limit per IP (AUD-04) tidak tercampur antar-test paralel. */
export function uniqueIp(): string {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

/**
 * `api`: klien API dengan X-Client-Id dan IP unik per test, agar kunci login (per klien)
 * dan rate limit (per IP) tidak tercampur antar-test yang berjalan paralel.
 * Browser juga mendapat IP unik lewat `extraHTTPHeaders`.
 */
export const test = base.extend<{ clientId: string; testIp: string; api: APIRequestContext }>({
  clientId: async ({}, provide, testInfo) => {
    await provide(`test-${testInfo.testId}-${testInfo.repeatEachIndex}-${testInfo.retry}-${Date.now()}`);
  },
  testIp: async ({}, provide) => {
    await provide(uniqueIp());
  },
  extraHTTPHeaders: async ({ testIp }, provide) => {
    await provide({ "X-Forwarded-For": testIp });
  },
  api: async ({ playwright, baseURL, clientId, testIp }, provide) => {
    const context = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { "X-Client-Id": clientId, "X-Forwarded-For": testIp } });
    await provide(context);
    await context.dispose();
  },
});

export { expect };

export async function apiLogin(api: APIRequestContext, username = "kimi", password = PASSWORD): Promise<string> {
  const response = await api.post("/api/v1/auth/login", { data: { username, password } });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).token as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function uiLogin(page: Page, username = "kimi", password = PASSWORD) {
  await page.goto("/masuk");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByTestId("login-submit").click();
}

/** Format error seragam (FR-10). */
export async function expectApiError(response: { status(): number; json(): Promise<unknown> }, status: number, code: string) {
  expect(response.status()).toBe(status);
  const body = (await response.json()) as { error: { code: string; message: string } };
  expect(body.error.code).toBe(code);
  expect(typeof body.error.message).toBe("string");
  expect(body.error.message.length).toBeGreaterThan(0);
  return body as { error: { code: string; message: string; fields?: Record<string, string> } };
}

/** Keluar lewat menu avatar di bilah atas. */
export async function uiLogout(page: Page) {
  await page.getByTestId("header-user-menu").click();
  await page.getByTestId("header-logout").click();
}

export async function setPracticeMode(
  api: APIRequestContext,
  token: string,
  settings: Partial<{ bugMode: boolean; slowNetwork: boolean; randomErrors: boolean }>,
) {
  const response = await api.put("/api/v1/sandbox/settings", {
    headers: bearer(token),
    data: { bugMode: false, slowNetwork: false, randomErrors: false, ...settings },
  });
  expect(response.status()).toBe(200);
}

/**
 * Transfer lewat API, termasuk langkah OTP bila nominal di atas Rp1.000.000 (FR-03).
 * `token` kosong berarti memakai cookie sesi (mis. `page.request`).
 */
export async function transferWithOtp(api: APIRequestContext, data: Record<string, unknown>, token?: string) {
  const headers = { ...(token ? bearer(token) : {}), "Idempotency-Key": crypto.randomUUID() };
  const first = await api.post("/api/v1/transfers", { headers, data });
  if (first.status() !== 202) return first;
  const { otpToken } = await first.json();
  return api.post("/api/v1/transfers", { headers, data: { ...data, otpToken, otpCode: "123456" } });
}
