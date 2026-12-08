import { randomUUID } from "node:crypto";

import { expect, test, uiLogin } from "../support/fixtures";

const wibDaysAgo = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86_400_000).toISOString().slice(0, 10);

test.beforeEach(async ({ page }) => {
  await uiLogin(page, "kimi");
  await expect(page.getByTestId("header-user-name")).toBeVisible();
});

test("AUD-08: rentang yang dilengkapi otomatis terlihat di form", async ({ page }) => {
  await page.getByTestId("nav-mutasi").click();
  await page.getByTestId("mutasi-filter-from").fill(wibDaysAgo(20));
  await page.getByTestId("mutasi-filter-submit").click();
  await expect(page.getByTestId("mutasi-filter-to")).toHaveValue(wibDaysAgo(0));
  await expect(page.getByTestId("mutasi-applied-range")).toContainText(`${wibDaysAgo(20)} sampai ${wibDaysAgo(0)}`);
});

test("AUD-09: halaman di luar jangkauan", async ({ page }) => {
  await page.goto("/akun/mutasi?page=9");
  await expect(page.getByTestId("mutasi-page-out-of-range")).toContainText("Halaman 9 tidak ada");
  await expect(page.getByTestId("mutasi-page-info")).toHaveCount(0);
  await page.getByTestId("mutasi-page-out-of-range").getByRole("link").click();
  await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 4 dari 4");
});

test("AUD-10: error server saat kirim membawa kembali ke field nominal", async ({ page }) => {
  await page.getByTestId("nav-transfer").click();
  await page.getByTestId("transfer-payee-pye_kimi_01").click();
  await page.getByTestId("transfer-amount").fill("10000");
  await page.getByTestId("transfer-next").click();
  await expect(page.getByTestId("transfer-confirm")).toBeVisible();

  // Batas harian habis dari "tab lain" setelah halaman dimuat: hanya server yang tahu.
  for (let i = 0; i < 2; i++) {
    const response = await page.request.post("/api/v1/transfers", {
      headers: { "Idempotency-Key": randomUUID() },
      data: { accountNumber: "7701000003", amount: 25_000_000 },
    });
    expect(response.status()).toBe(201);
  }
  await page.getByTestId("transfer-submit").click();
  await expect(page.getByTestId("transfer-step-amount")).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("transfer-amount-error")).toHaveText("Melebihi batas transfer harian Rp50.000.000.");
  await expect(page.getByTestId("transfer-amount")).toHaveValue("10.000");
});

test("AUD-11: form tambah penerima nonaktif saat sudah 20", async ({ page }) => {
  for (let i = 6; i <= 22; i++) {
    const response = await page.request.post("/api/v1/payees", {
      data: { accountNumber: `77010000${String(i).padStart(2, "0")}`, nickname: `P${i}` },
    });
    expect(response.status()).toBe(201);
  }
  await page.getByTestId("nav-penerima").click();
  await expect(page.getByTestId("payees-count")).toHaveText("20/20 penerima");
  await expect(page.getByTestId("payees-limit-reached")).toBeVisible();
  await expect(page.getByTestId("payees-add-account")).toBeDisabled();
  await expect(page.getByTestId("payees-add-check")).toBeDisabled();

  await page.getByTestId("payee-item").last().getByTestId("payee-delete").click();
  await page.getByTestId("payees-delete-confirm").click();
  await expect(page.getByTestId("payees-limit-reached")).toHaveCount(0);
  await expect(page.getByTestId("payees-add-account")).toBeEnabled();
});
