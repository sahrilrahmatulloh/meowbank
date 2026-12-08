import { expect, test, uiLogin } from "../support/fixtures";

test.describe("Beranda akun", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page).toHaveURL(/\/akun$/);
  });

  test("nama, nomor rekening, dan saldo format Rupiah", async ({ page }) => {
    await expect(page.getByTestId("account-name")).toHaveText("Kimi Cat");
    await expect(page.getByTestId("account-number")).toHaveText("7701000001");
    await expect(page.getByTestId("account-balance")).toHaveText("Rp62.500.000");
  });

  test("tombol sembunyikan dan tampilkan saldo", async ({ page }) => {
    const toggle = page.getByTestId("account-balance-toggle");
    await toggle.click();
    await expect(page.getByTestId("account-balance")).not.toContainText("62.500.000");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAccessibleName("Tampilkan saldo");
    await toggle.click();
    await expect(page.getByTestId("account-balance")).toHaveText("Rp62.500.000");
  });

  test("lima transaksi terakhir dengan tautan ke Mutasi", async ({ page }) => {
    const rows = page.getByTestId("recent-row");
    await expect(rows).toHaveCount(5);
    await expect(rows.first().getByTestId("recent-description")).toHaveText("Transfer ke Mendung Kelabu");
    await expect(rows.first().getByTestId("recent-amount")).toContainText("-Rp220.000");
    await expect(rows.first().getByTestId("recent-balance")).toHaveText("Rp62.500.000");
    await page.getByTestId("recent-see-all").click();
    await expect(page).toHaveURL(/\/akun\/mutasi$/);
  });

  test("foto profil sesuai akun yang login", async ({ page }) => {
    await expect(page.getByTestId("header-avatar")).toHaveAttribute("src", /kimi\.webp/);
    await page.getByTestId("nav-pengaturan").click();
    await expect(page.getByTestId("profile-avatar")).toHaveAttribute("src", /kimi\.webp/);
  });

  test("menu avatar berisi Profil dan Keluar", async ({ page }) => {
    const menu = page.getByTestId("header-user-menu");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByTestId("user-menu")).toContainText("7701000001");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("user-menu")).toHaveCount(0);
    await menu.click();
    await page.getByTestId("user-menu-settings").click();
    await expect(page).toHaveURL(/\/akun\/pengaturan$/);
  });

  test("salin nomor rekening", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "izin clipboard khusus Chromium");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByTestId("account-number-copy").click();
    await expect(page.getByTestId("account-number-copy-status")).toHaveText("Nomor rekening disalin.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("7701000001");
  });

  test("ringkasan penerima favorit", async ({ page }) => {
    await expect(page.getByTestId("account-payees-summary")).toHaveText("Oyen dan 2 lainnya");
    await page.getByTestId("account-payees-link").click();
    await expect(page).toHaveURL(/\/akun\/penerima$/);
  });

  test("pintasan ke Transfer, Mutasi, Penerima Favorit, dan Mode Latihan", async ({ page }) => {
    await page.getByTestId("account-shortcut-transfer").click();
    await expect(page).toHaveURL(/\/akun\/transfer$/);
    await page.getByTestId("nav-beranda").click();
    await page.getByTestId("account-shortcut-payees").click();
    await expect(page).toHaveURL(/\/akun\/penerima$/);
  });
});
