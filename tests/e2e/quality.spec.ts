import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test, uiLogin } from "../support/fixtures";

async function expectNoSeriousA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`Aksesibilitas (mode ${colorScheme === "light" ? "terang" : "gelap"})`, () => {
    test.use({ colorScheme });

    test("halaman publik", async ({ page }) => {
      for (const path of ["/", "/masuk", "/latihan", "/api/docs"]) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(colorScheme);
        // Swagger UI dimuat di browser: tunggu sampai tampil agar ikut diperiksa.
        if (path === "/api/docs") await expect(page.getByTestId("swagger-ui").locator(".opblock").first()).toBeVisible();
        await expectNoSeriousA11yViolations(page);
      }
    });

    test("Swagger UI saat operasi dibuka dan dicoba", async ({ page }) => {
      await page.goto("/api/docs");
      const login = page.locator("#operations-Auth-post_auth_login");
      await login.locator(".opblock-summary").click();
      await login.getByRole("button", { name: "Try it out" }).click();
      await login.locator("textarea.body-param__text").fill(JSON.stringify({ username: "kimi", password: "meow123" }));
      await login.getByRole("button", { name: "Execute" }).click();
      await expect(login.locator(".live-responses-table tbody .response-col_status").first()).toHaveText("200");
      await page.locator("#operations-Mutasi-get_transactions .opblock-summary").click();
      await page.locator(".btn.authorize").first().click();
      await expect(page.locator(".modal-ux")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    });

    test("halaman Masuk dengan pesan error", async ({ page }) => {
      await page.goto("/masuk");
      await page.getByTestId("login-submit").click();
      await expect(page.getByTestId("login-username-error")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    });

    test("halaman setelah login", async ({ page }) => {
      await uiLogin(page, "kimi");
      await expect(page.getByTestId("header-user-name")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("nav-pengaturan").click();
      await expect(page.getByTestId("profile-name")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("nav-mutasi").click();
      await expect(page.getByTestId("mutasi-row").first()).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    });

    test("penerima favorit, mode latihan, dan panel notifikasi", async ({ page }) => {
      await uiLogin(page, "kimi");
      await page.getByTestId("nav-penerima").click();
      await expect(page.getByTestId("payee-item").first()).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("payee-item").first().getByTestId("payee-delete").click();
      await expect(page.getByTestId("payees-delete-dialog")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("payees-delete-cancel").click();
      await page.getByTestId("nav-mode-latihan").click();
      await page.getByTestId("practice-bugMode").check();
      await page.getByTestId("practice-save").click();
      await expect(page.getByTestId("header-practice-mode")).toBeVisible();
      // Tunggu <title> selesai diperbarui setelah router.refresh().
      await expect(page).toHaveTitle(/^Mode Latihan \|/);
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("header-notifications").click();
      await expect(page.getByTestId("notifications-panel")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    });

    test("alur transfer", async ({ page }) => {
      await uiLogin(page, "kimi");
      await page.getByTestId("nav-transfer").click();
      await expect(page.getByTestId("transfer-step-recipient")).toBeVisible();
      await page.getByTestId("transfer-account").fill("7701000002");
      await page.getByTestId("transfer-check").click();
      await expect(page.getByTestId("transfer-account-name")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("transfer-account-continue").click();
      await page.getByTestId("transfer-next").click();
      await expect(page.getByTestId("transfer-amount-error")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("transfer-amount").fill("10000");
      await page.getByTestId("transfer-next").click();
      await expect(page.getByTestId("transfer-confirm")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
      await page.getByTestId("transfer-submit").click();
      await expect(page.getByTestId("receipt-status")).toBeVisible();
      await expectNoSeriousA11yViolations(page);
    });
  });
}

test("tombol tema mengganti mode terang dan gelap", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveClass("light");
  await page.getByTestId("theme-toggle").click();
  await expect(html).toHaveClass("dark");
  await expect(page.getByTestId("theme-toggle")).toHaveAccessibleName("Ganti ke mode terang");
});

test.describe("Responsif mulai 360px", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("tidak ada scroll horizontal", async ({ page }) => {
    const hasOverflow = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    for (const path of ["/", "/masuk", "/latihan", "/api/docs"]) {
      await page.goto(path);
      expect(await hasOverflow(), path).toBe(false);
    }
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    expect(await hasOverflow()).toBe(false);
    await page.getByTestId("nav-pengaturan").click();
    await expect(page.getByTestId("profile-name")).toBeVisible();
    expect(await hasOverflow()).toBe(false);
    for (const [nav, ready] of [["nav-transfer", "transfer-step-recipient"], ["nav-mutasi", "mutasi-total"], ["nav-penerima", "payees-count"], ["nav-mode-latihan", "practice-form"]]) {
      await page.getByTestId(nav).click();
      await expect(page.getByTestId(ready)).toBeVisible();
      expect(await hasOverflow(), nav).toBe(false);
    }
  });
});
