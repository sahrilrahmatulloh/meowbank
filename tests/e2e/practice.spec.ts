import { expect, test, uiLogin } from "../support/fixtures";

test.describe("Mode Latihan", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    await page.getByTestId("nav-mode-latihan").click();
    await expect(page.getByTestId("page-title")).toHaveText("Mode Latihan");
  });

  test("semua mati di awal dan tidak ada label di header", async ({ page }) => {
    for (const key of ["bugMode", "slowNetwork", "randomErrors"]) {
      await expect(page.getByTestId(`practice-${key}`)).not.toBeChecked();
    }
    await expect(page.getByTestId("header-practice-mode")).toHaveCount(0);
  });

  test("menyalakan mode bug menampilkan label di header, reset mematikannya", async ({ page }) => {
    await page.getByTestId("practice-bugMode").check();
    await page.getByTestId("practice-save").click();
    await expect(page.getByTestId("practice-status")).toHaveText("Pengaturan Mode Latihan disimpan.");
    await expect(page.getByTestId("header-practice-mode")).toContainText("Bug");

    // Bug BUG-03 terlihat dari UI transfer: Rp10.000 ditolak walau sesuai aturan.
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await page.getByTestId("transfer-amount").fill("10000");
    await page.getByTestId("transfer-next").click();
    await page.getByTestId("transfer-submit").click();
    // Error dari server membawa kembali ke langkah nominal (AUD-10).
    await expect(page.getByTestId("transfer-step-amount")).toHaveAttribute("aria-current", "step");
    await expect(page.getByTestId("transfer-amount-error")).toHaveText("Nominal minimal Rp10.000.");

    await page.getByTestId("nav-pengaturan").click();
    await page.getByTestId("settings-reset").click();
    await expect(page.getByTestId("settings-reset-status")).toBeVisible();
    await expect(page.getByTestId("header-practice-mode")).toHaveCount(0);
  });

  test("label menampilkan semua mode yang aktif", async ({ page }) => {
    await page.getByTestId("practice-slowNetwork").check();
    await page.getByTestId("practice-randomErrors").check();
    await page.getByTestId("practice-save").click();
    await expect(page.getByTestId("header-practice-mode")).toContainText("Lambat, Error acak", { timeout: 15_000 });
  });
});
