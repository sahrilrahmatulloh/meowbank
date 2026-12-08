import type { Page } from "@playwright/test";

import { expect, test, uiLogin } from "../support/fixtures";

// Setiap elemen ber-data-testid juga punya id (selector #id untuk Selenium, Katalon, Robot Framework, dll.),
// dan id unik di setiap halaman. Elemen berulang memakai akhiran id datanya, mis. mutasi-row-trx_kimi_040.

async function expectIdsComplete(page: Page, where: string) {
  const problems = await page.evaluate(() => {
    // Isi Swagger UI dibuat pustaka pihak ketiga; tidak termasuk aturan ini.
    const ours = (el: Element) => !el.closest('[data-testid="swagger-ui"]') || el.getAttribute("data-testid") === "swagger-ui";
    const ids = [...document.querySelectorAll("[id]")].filter(ours).map((el) => el.id);
    const duplicates = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    const missing = [...document.querySelectorAll("[data-testid]")].filter((el) => ours(el) && !el.id).map((el) => el.getAttribute("data-testid"));
    return { duplicates, missing };
  });
  expect(problems, where).toEqual({ duplicates: [], missing: [] });
}

test("halaman publik", async ({ page }) => {
  for (const path of ["/", "/masuk", "/latihan", "/api/docs", "/tidak-ada"]) {
    await page.goto(path);
    if (path === "/api/docs") await expect(page.getByTestId("swagger-ui").locator(".opblock").first()).toBeVisible();
    await expectIdsComplete(page, path);
  }
  await page.goto("/masuk");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("login-username-error")).toBeVisible();
  await expectIdsComplete(page, "/masuk dengan error");
});

test("login OTP", async ({ page }) => {
  await uiLogin(page, "mochi");
  await expect(page.getByTestId("otp-form")).toBeVisible();
  await page.getByTestId("otp-code").fill("000000");
  await page.getByTestId("otp-submit").click();
  await expect(page.getByTestId("otp-error")).toBeVisible();
  await expectIdsComplete(page, "form OTP login");
});

test("halaman setelah login, termasuk menu dan panel", async ({ page }) => {
  await uiLogin(page, "kimi");
  await expect(page.getByTestId("header-user-name")).toBeVisible();
  await expectIdsComplete(page, "/akun");
  await expect(page.locator("#account-balance")).toHaveText("Rp62.500.000");

  await page.locator("#header-notifications").click();
  await expect(page.locator("#notifications-panel")).toBeVisible();
  await expectIdsComplete(page, "panel notifikasi");
  await page.keyboard.press("Escape");

  await page.locator("#header-user-menu").click();
  await expect(page.locator("#user-menu")).toBeVisible();
  await expectIdsComplete(page, "menu avatar");
  await page.keyboard.press("Escape");

  for (const [nav, ready] of [
    ["nav-mutasi", "mutasi-total"],
    ["nav-penerima", "payees-count"],
    ["nav-mode-latihan", "practice-form"],
    ["nav-pengaturan", "profile-name"],
  ]) {
    await page.locator(`#${nav}`).click();
    await expect(page.locator(`#${ready}`)).toBeVisible();
    await expectIdsComplete(page, nav);
  }
});

test("alur transfer sampai OTP dan bukti transfer", async ({ page }) => {
  await uiLogin(page, "kimi");
  await page.locator("#nav-transfer").click();
  await page.locator("#transfer-account").fill("7709999999");
  await page.locator("#transfer-check").click();
  await expect(page.locator("#transfer-account-error")).toBeVisible();
  await expectIdsComplete(page, "transfer: langkah penerima");

  await page.locator("#transfer-payee-pye_kimi_01").click();
  await page.locator("#transfer-amount").fill("1500000");
  await page.locator("#transfer-note").fill("x".repeat(51));
  await page.locator("#transfer-next").click();
  await expect(page.locator("#transfer-note-error")).toBeVisible();
  await expectIdsComplete(page, "transfer: langkah nominal");

  await page.locator("#transfer-note").fill("Sewa");
  await page.locator("#transfer-next").click();
  await expect(page.locator("#transfer-confirm")).toBeVisible();
  await expectIdsComplete(page, "transfer: konfirmasi");

  await page.locator("#transfer-submit").click();
  await expect(page.locator("#otp-form")).toBeVisible();
  await expectIdsComplete(page, "transfer: OTP");
  await page.locator("#otp-code").fill("123456");
  await page.locator("#otp-submit").click();
  await expect(page.locator("#receipt-status")).toBeVisible();
  await expectIdsComplete(page, "bukti transfer");
});

test("penerima favorit: ubah, tambah, dan dialog hapus", async ({ page }) => {
  await uiLogin(page, "kimi");
  await page.locator("#nav-penerima").click();
  await expect(page.locator("#payee-item-pye_kimi_01")).toBeVisible();
  await expect(page.locator("#payee-nickname-pye_kimi_01")).toHaveText("Oyen");

  await page.locator("#payee-edit-pye_kimi_02").click();
  await expect(page.locator("#payee-edit-nickname")).toBeFocused();
  await expectIdsComplete(page, "penerima: ubah");
  await page.locator("#payee-edit-cancel").click();

  await page.locator("#payees-add-account").fill("7701000006");
  await page.locator("#payees-add-check").click();
  await expect(page.locator("#payees-add-owner")).toHaveText("Belang Tiga");
  await expectIdsComplete(page, "penerima: tambah");

  await page.locator("#payee-delete-pye_kimi_01").click();
  await expect(page.locator("#payees-delete-dialog")).toBeVisible();
  await expectIdsComplete(page, "penerima: dialog hapus");
});
