import { expect, test, uiLogin } from "../support/fixtures";

test.describe("Notifikasi", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
  });

  test("badge belum dibaca dan panel notifikasi", async ({ page }) => {
    const bell = page.getByTestId("header-notifications");
    await expect(page.getByTestId("header-notifications-badge")).toHaveText("2");
    await expect(bell).toHaveAccessibleName("Notifikasi, 2 belum dibaca");
    await bell.click();
    await expect(page.getByTestId("notification-item")).toHaveCount(2);
    await page.getByTestId("notifications-read-all").click();
    await expect(page.getByTestId("header-notifications-badge")).toHaveCount(0);
    await expect(bell).toHaveAccessibleName("Notifikasi");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("notifications-panel")).toHaveCount(0);
  });

  test("transfer berhasil memunculkan notifikasi yang menautkan ke bukti transfer", async ({ page }) => {
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await page.getByTestId("transfer-amount").fill("75000");
    await page.getByTestId("transfer-next").click();
    await page.getByTestId("transfer-submit").click();
    await expect(page.getByTestId("receipt-status")).toBeVisible();
    const reference = await page.getByTestId("receipt-reference").textContent();

    await expect(page.getByTestId("header-notifications-badge")).toHaveText("3");
    await page.getByTestId("header-notifications").click();
    const first = page.getByTestId("notification-item").first();
    await expect(first).toContainText("Transfer berhasil");
    await expect(first).toContainText(`Rp75.000 terkirim ke Oyen Jingga. Ref ${reference}.`);
    await expect(first).toHaveAttribute("data-read", "false");

    // Tutup panel dulu: di layar kecil panel menutupi menu.
    await page.keyboard.press("Escape");
    await page.getByTestId("nav-beranda").click();
    await page.getByTestId("header-notifications").click();
    await page.getByTestId("notification-item").first().getByRole("link").click();
    await expect(page).toHaveURL(/\/akun\/transfer\/trf_/);
    await expect(page.getByTestId("receipt-reference")).toHaveText(reference!);
    await expect(page.getByTestId("header-notifications-badge")).toHaveText("2");
  });
});
