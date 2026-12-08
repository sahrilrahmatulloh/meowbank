import type { Page } from "@playwright/test";

import { expect, test, uiLogin } from "../support/fixtures";

async function openTransfer(page: Page, username = "kimi") {
  await uiLogin(page, username);
  await expect(page.getByTestId("header-user-name")).toBeVisible();
  await page.getByTestId("nav-transfer").click();
  await expect(page.getByTestId("transfer-step-recipient")).toHaveAttribute("aria-current", "step");
}

test.describe("Transfer sesama MeowBank", () => {
  test("dari penerima favorit sampai bukti transfer dan mutasi", async ({ page }) => {
    await openTransfer(page);
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await expect(page.getByTestId("transfer-recipient-name")).toHaveText("Oyen Jingga");

    await page.getByTestId("transfer-amount").fill("150000");
    await expect(page.getByTestId("transfer-amount")).toHaveValue("150.000");
    await page.getByTestId("transfer-note").fill("Bayar makan");
    await expect(page.getByTestId("transfer-note-count")).toHaveText("11/50 karakter");
    await page.getByTestId("transfer-next").click();

    await expect(page.getByTestId("transfer-step-confirm")).toHaveAttribute("aria-current", "step");
    await expect(page.getByTestId("transfer-confirm-name")).toHaveText("Oyen Jingga");
    await expect(page.getByTestId("transfer-confirm-amount")).toHaveText("Rp150.000");
    await expect(page.getByTestId("transfer-confirm-fee")).toHaveText("Gratis");
    await expect(page.getByTestId("transfer-confirm-total")).toHaveText("Rp150.000");
    await expect(page.getByTestId("transfer-confirm-note")).toHaveText("Bayar makan");

    await page.getByTestId("transfer-submit").click();
    await expect(page).toHaveURL(/\/akun\/transfer\/trf_/);
    await expect(page.getByTestId("receipt-status")).toHaveText("Transfer berhasil");
    await expect(page.getByTestId("receipt-reference")).toHaveText(/^MB\d{10}$/);
    await expect(page.getByTestId("receipt-time")).toContainText("WIB");
    await expect(page.getByTestId("receipt-to")).toHaveText("Oyen Jingga · 7701000002");
    await expect(page.getByTestId("receipt-balance")).toHaveText("Rp62.350.000");
    const reference = await page.getByTestId("receipt-reference").textContent();

    await page.getByTestId("receipt-see-mutasi").click();
    const first = page.getByTestId("mutasi-row").first();
    await expect(first.getByTestId("mutasi-reference")).toHaveText(reference!);
    await expect(first.getByTestId("mutasi-description")).toHaveText("Transfer ke Oyen Jingga - Bayar makan");
    await expect(first.getByTestId("mutasi-amount")).toContainText("-Rp150.000");

    await page.getByTestId("nav-beranda").click();
    await expect(page.getByTestId("account-balance")).toHaveText("Rp62.350.000");
  });

  test("penerima baru lewat cek rekening", async ({ page }) => {
    await openTransfer(page);
    await expect(page.getByTestId("transfer-bank")).toHaveValue("MEOW");
    await page.getByTestId("transfer-account").fill("7701000006");
    await page.getByTestId("transfer-check").click();
    await expect(page.getByTestId("transfer-account-name")).toHaveText("Belang Tiga");
    await page.getByTestId("transfer-account-continue").click();
    await expect(page.getByTestId("transfer-recipient-name")).toHaveText("Belang Tiga");
    await expect(page.getByTestId("transfer-recipient-account")).toHaveText("7701000006");
  });

  test("cek rekening: kosong, format salah, tidak terdaftar, rekening sendiri", async ({ page }) => {
    await openTransfer(page);
    const error = page.getByTestId("transfer-account-error");
    await page.getByTestId("transfer-check").click();
    await expect(error).toHaveText("Nomor rekening wajib diisi.");
    await page.getByTestId("transfer-account").fill("123");
    await page.getByTestId("transfer-check").click();
    await expect(error).toHaveText("Nomor rekening harus 10 digit angka.");
    await page.getByTestId("transfer-account").fill("7709999999");
    await page.getByTestId("transfer-check").click();
    await expect(error).toHaveText("Nomor rekening tidak terdaftar.");
    await expect(page.getByTestId("transfer-account-result")).toHaveCount(0);
    await page.getByTestId("transfer-account").fill("7701000001");
    await page.getByTestId("transfer-check").click();
    await expect(error).toHaveText("Tidak bisa transfer ke rekening sendiri.");
  });

  test("validasi nominal dan berita", async ({ page }) => {
    await openTransfer(page);
    await page.getByTestId("transfer-payee-pye_kimi_02").click();
    const amountError = page.getByTestId("transfer-amount-error");

    await page.getByTestId("transfer-next").click();
    await expect(amountError).toHaveText("Nominal wajib diisi.");

    // Input hanya menerima angka; huruf diabaikan.
    await page.getByTestId("transfer-amount").fill("abc9999");
    await expect(page.getByTestId("transfer-amount")).toHaveValue("9.999");
    await page.getByTestId("transfer-next").click();
    await expect(amountError).toHaveText("Nominal minimal Rp10.000.");

    await page.getByTestId("transfer-amount").fill("25000001");
    await page.getByTestId("transfer-next").click();
    await expect(amountError).toHaveText("Nominal maksimal Rp25.000.000 per transaksi.");

    await page.getByTestId("transfer-amount").fill("10000");
    await page.getByTestId("transfer-note").fill("x".repeat(51));
    await page.getByTestId("transfer-next").click();
    await expect(amountError).toHaveCount(0);
    await expect(page.getByTestId("transfer-note-error")).toHaveText("Berita maksimal 50 karakter.");
    await expect(page.getByTestId("transfer-step-amount")).toHaveAttribute("aria-current", "step");
  });

  test("saldo tidak cukup (oyen)", async ({ page }) => {
    await openTransfer(page, "oyen");
    await expect(page.getByTestId("transfer-payees-empty")).toBeVisible();
    await page.getByTestId("transfer-account").fill("7701000001");
    await page.getByTestId("transfer-check").click();
    await page.getByTestId("transfer-account-continue").click();
    await page.getByTestId("transfer-amount").fill("30000");
    await page.getByTestId("transfer-next").click();
    await expect(page.getByTestId("transfer-amount-error")).toHaveText("Saldo tidak cukup.");
  });

  test("tombol Ubah kembali ke nominal tanpa kehilangan isian", async ({ page }) => {
    await openTransfer(page);
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await page.getByTestId("transfer-amount").fill("20000");
    await page.getByTestId("transfer-next").click();
    await page.getByTestId("transfer-edit").click();
    await expect(page.getByTestId("transfer-amount")).toHaveValue("20.000");
  });

  test("tombol kirim terkunci setelah diklik dan hanya satu transfer terkirim", async ({ page }) => {
    await openTransfer(page);
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await page.getByTestId("transfer-amount").fill("10000");
    await page.getByTestId("transfer-next").click();

    let posts = 0;
    await page.route("**/api/v1/transfers", async (route) => {
      posts++;
      // Tahan sebentar agar status terkunci sempat diamati.
      await new Promise((r) => setTimeout(r, 500));
      await route.continue();
    });
    const submit = page.getByTestId("transfer-submit");
    await submit.click();
    await expect(submit).toBeDisabled();
    await submit.click({ force: true }).catch(() => {});
    await expect(page.getByTestId("receipt-status")).toBeVisible();
    expect(posts).toBe(1);
    await page.getByTestId("nav-mutasi").click();
    await expect(page.getByTestId("mutasi-total")).toHaveText("41 transaksi");
  });

  test("penerima FishBank belum bisa dipilih", async ({ page }) => {
    await openTransfer(page);
    await expect(page.getByTestId("transfer-payee-pye_kimi_03")).toBeDisabled();
  });

  test("bukti transfer yang tidak ada menampilkan 404", async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    const response = await page.goto("/akun/transfer/trf_tidak-ada");
    expect(response?.status()).toBe(404);
    await expect(page.getByTestId("not-found-title")).toBeVisible();
  });
});
