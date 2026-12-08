import { readFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import { expect, PASSWORD, test, uiLogin } from "../support/fixtures";

async function loggedIn(page: Page, username = "kimi") {
  await uiLogin(page, username);
  await expect(page.getByTestId("header-user-name")).toBeVisible();
}

test.describe("OTP login mochi", () => {
  test("kode salah menampilkan sisa percobaan; 3 kali kembali ke form masuk", async ({ page }) => {
    await uiLogin(page, "mochi");
    for (const left of [2, 1]) {
      await page.getByTestId("otp-code").fill("000000");
      await page.getByTestId("otp-submit").click();
      await expect(page.getByTestId("otp-error")).toHaveText(`Kode OTP salah. Sisa ${left} percobaan.`);
    }
    await page.getByTestId("otp-code").fill("000000");
    await page.getByTestId("otp-submit").click();
    await expect(page.getByTestId("otp-form")).toHaveCount(0);
    await expect(page.getByTestId("login-error")).toContainText("dibatalkan");
  });

  test("hitung mundur 60 detik dan kirim ulang", async ({ page }) => {
    await page.clock.install();
    await page.goto("/masuk");
    await page.getByLabel("Username").fill("mochi");
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByTestId("login-submit").click();

    await expect(page.getByTestId("otp-countdown")).toHaveText(/Kode berlaku (60|59) detik lagi\./);
    await expect(page.getByTestId("otp-resend")).toBeDisabled();
    await page.clock.fastForward("01:01");
    await expect(page.getByTestId("otp-countdown")).toHaveText("Kode OTP kedaluwarsa. Tekan Kirim ulang.");
    await page.getByTestId("otp-resend").click();
    await expect(page.getByTestId("otp-notice")).toHaveText("Kode OTP baru sudah dikirim.");
    await expect(page.getByTestId("otp-countdown")).toHaveText(/Kode berlaku (60|59) detik lagi\./);

    await page.getByTestId("otp-code").fill("123456");
    await page.getByTestId("otp-submit").click();
    await expect(page.getByTestId("header-user-name")).toHaveText("Mochi Putih");
  });
});

test.describe("Transfer Tahap 3", () => {
  test("di atas Rp1.000.000 memakai OTP", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await page.getByTestId("transfer-amount").fill("1500000");
    await page.getByTestId("transfer-next").click();
    await expect(page.getByTestId("transfer-otp-note")).toBeVisible();
    await page.getByTestId("transfer-submit").click();

    await expect(page.getByTestId("otp-demo-code")).toHaveText("123456");
    await page.getByTestId("otp-code").fill("999999");
    await page.getByTestId("otp-submit").click();
    await expect(page.getByTestId("otp-error")).toHaveText("Kode OTP salah. Sisa 2 percobaan.");
    await page.getByTestId("otp-code").fill("123456");
    await page.getByTestId("otp-submit").click();
    await expect(page.getByTestId("receipt-amount")).toHaveText("Rp1.500.000");
  });

  test("tepat Rp1.000.000 tanpa OTP", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-payee-pye_kimi_01").click();
    await page.getByTestId("transfer-amount").fill("1000000");
    await page.getByTestId("transfer-next").click();
    await expect(page.getByTestId("transfer-otp-note")).toHaveCount(0);
    await page.getByTestId("transfer-submit").click();
    await expect(page.getByTestId("receipt-status")).toBeVisible();
  });

  test("ke FishBank: pilih bank, cek rekening, biaya Rp2.500", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-bank").selectOption("FISH");
    await page.getByTestId("transfer-account").fill("8802000002");
    await page.getByTestId("transfer-check").click();
    await expect(page.getByTestId("transfer-account-name")).toHaveText("Dori Biru");
    await page.getByTestId("transfer-account-continue").click();
    await expect(page.getByTestId("transfer-recipient-bank")).toHaveText("FishBank");
    await page.getByTestId("transfer-amount").fill("50000");
    await page.getByTestId("transfer-next").click();
    await expect(page.getByTestId("transfer-confirm-bank")).toHaveText("FishBank");
    await expect(page.getByTestId("transfer-confirm-fee")).toHaveText("Rp2.500");
    await expect(page.getByTestId("transfer-confirm-total")).toHaveText("Rp52.500");
    await page.getByTestId("transfer-submit").click();
    await expect(page.getByTestId("receipt-fee")).toHaveText("Rp2.500");
    await expect(page.getByTestId("receipt-bank")).toHaveText("FishBank");

    await page.getByTestId("receipt-see-mutasi").click();
    await expect(page.getByTestId("mutasi-description").first()).toHaveText("Biaya transfer ke FishBank");
    await expect(page.getByTestId("mutasi-description").nth(1)).toHaveText("Transfer ke Dori Biru (FishBank)");
  });

  test("rekening MeowBank tidak ditemukan saat bank FishBank dipilih", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-bank").selectOption("FISH");
    await page.getByTestId("transfer-account").fill("7701000002");
    await page.getByTestId("transfer-check").click();
    await expect(page.getByTestId("transfer-account-error")).toHaveText("Nomor rekening tidak terdaftar.");
  });

  test("saldo tidak cukup termasuk biaya (oyen ke FishBank)", async ({ page }) => {
    await loggedIn(page, "oyen");
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-bank").selectOption("FISH");
    await page.getByTestId("transfer-account").fill("8802000001");
    await page.getByTestId("transfer-check").click();
    await page.getByTestId("transfer-account-continue").click();
    await page.getByTestId("transfer-amount").fill("23000");
    await page.getByTestId("transfer-next").click();
    await expect(page.getByTestId("transfer-amount-error")).toHaveText("Saldo tidak cukup.");
  });

  test("unduh bukti transfer PDF", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-transfer").click();
    await page.getByTestId("transfer-payee-pye_kimi_02").click();
    await page.getByTestId("transfer-amount").fill("20000");
    await page.getByTestId("transfer-next").click();
    await page.getByTestId("transfer-submit").click();
    const reference = await page.getByTestId("receipt-reference").textContent();

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("receipt-download").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`bukti-transfer-${reference}.pdf`);
    const bytes = await readFile((await download.path())!);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  });
});

test.describe("Mutasi Tahap 3", () => {
  test("unduh CSV sesuai filter aktif", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-mutasi").click();
    await page.getByTestId("mutasi-filter-q").fill("gaji");
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page.getByTestId("mutasi-total")).toHaveText("3 transaksi");

    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("mutasi-download-csv").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("mutasi-7701000001-semua.csv");
    const lines = (await readFile((await download.path())!, "utf8")).replace(/^﻿/, "").trim().split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines.slice(1).every((line) => line.includes("Gaji bulanan"))).toBe(true);
  });

  test("pencarian nomor referensi", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-mutasi").click();
    const reference = (await page.getByTestId("mutasi-reference").first().textContent())!;
    await page.getByTestId("mutasi-filter-q").fill(reference);
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page.getByTestId("mutasi-total")).toHaveText("1 transaksi");
  });

  test("layar kecil: baris mutasi tampil sebagai kartu", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loggedIn(page);
    await page.getByTestId("nav-mutasi").click();
    await expect(page.getByTestId("mutasi-row").first()).toHaveCSS("display", "grid");
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(page.getByTestId("mutasi-row").first()).toHaveCSS("display", "table-row");
  });
});

test.describe("Keyboard dan fokus (AUD-12, AUD-17)", () => {
  test("dialog hapus penerima: Escape menutup, setelah hapus fokus ke pesan status", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-penerima").click();
    const deleteButton = page.getByTestId("payee-item").nth(1).getByTestId("payee-delete");
    await deleteButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("payees-delete-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("payees-delete-dialog")).toBeHidden();
    await expect(deleteButton).toBeFocused();

    await page.keyboard.press("Enter");
    await page.getByTestId("payees-delete-confirm").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("payees-status")).toBeFocused();
  });

  test("ubah penerima: input langsung fokus, Escape membatalkan", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-penerima").click();
    await page.getByTestId("payee-item").first().getByTestId("payee-edit").click();
    await expect(page.getByTestId("payee-edit-nickname")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("payee-edit-nickname")).toHaveCount(0);
  });

  test("cek rekening berhasil memindahkan fokus ke nama panggilan", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("nav-penerima").click();
    await page.getByTestId("payees-add-account").fill("7701000006");
    await page.getByTestId("payees-add-check").click();
    await expect(page.getByTestId("payees-add-nickname")).toBeFocused();
  });

  test("menu avatar dan panel notifikasi bisa dipakai dengan keyboard", async ({ page }) => {
    await loggedIn(page);
    await page.getByTestId("header-notifications").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("notifications-panel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("notifications-panel")).toHaveCount(0);
    await expect(page.getByTestId("header-notifications")).toBeFocused();

    await page.getByTestId("header-user-menu").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("user-menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("header-user-menu")).toBeFocused();
  });
});

test("jaringan lambat: tombol kirim terkunci dan menampilkan status selama menunggu", async ({ page }) => {
  await loggedIn(page);
  await page.getByTestId("nav-transfer").click();
  await page.getByTestId("transfer-payee-pye_kimi_01").click();
  await page.getByTestId("transfer-amount").fill("10000");
  await page.getByTestId("transfer-next").click();
  const settings = await page.request.put("/api/v1/sandbox/settings", { data: { bugMode: false, slowNetwork: true, randomErrors: false } });
  expect(settings.status()).toBe(200);

  const submit = page.getByTestId("transfer-submit");
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveAttribute("aria-busy", "true");
  await expect(submit).toHaveText("Mengirim…");
  await expect(page.getByTestId("receipt-status")).toBeVisible({ timeout: 20_000 });
});
