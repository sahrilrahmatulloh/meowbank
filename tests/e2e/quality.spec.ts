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
      for (const path of ["/", "/masuk", "/api/docs"]) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(colorScheme);
        await expectNoSeriousA11yViolations(page);
      }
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
    for (const path of ["/", "/masuk", "/api/docs"]) {
      await page.goto(path);
      expect(await hasOverflow(), path).toBe(false);
    }
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    expect(await hasOverflow()).toBe(false);
    await page.getByTestId("nav-pengaturan").click();
    await expect(page.getByTestId("profile-name")).toBeVisible();
    expect(await hasOverflow()).toBe(false);
  });
});
