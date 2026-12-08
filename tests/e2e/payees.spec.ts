import { expect, test, uiLogin } from "../support/fixtures";

test.describe("Penerima Favorit", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    await page.getByTestId("nav-penerima").click();
    await expect(page.getByTestId("page-title")).toHaveText("Penerima Favorit");
  });

  test("daftar penerima seed", async ({ page }) => {
    await expect(page.getByTestId("payees-count")).toHaveText("3/20 penerima");
    await expect(page.getByTestId("payee-nickname")).toHaveText(["Oyen", "Mochi", "Nemo Ikan"]);
    await expect(page.getByTestId("payee-item").nth(2).getByTestId("payee-bank")).toHaveText("FishBank");
  });

  test("tambah penerima lewat cek rekening", async ({ page }) => {
    await page.getByTestId("payees-add-account").fill("7701000006");
    await page.getByTestId("payees-add-check").click();
    await expect(page.getByTestId("payees-add-owner")).toHaveText("Belang Tiga");
    await page.getByTestId("payees-add-nickname").fill("Belang");
    await page.getByTestId("payees-add-save").click();
    await expect(page.getByTestId("payees-status")).toHaveText("Belang ditambahkan ke penerima favorit.");
    await expect(page.getByTestId("payees-count")).toHaveText("4/20 penerima");
    await expect(page.getByTestId("payee-nickname").last()).toHaveText("Belang");
  });

  test("validasi: nama panggilan kosong, dipakai, dan rekening tidak terdaftar", async ({ page }) => {
    await page.getByTestId("payees-add-account").fill("7709999999");
    await page.getByTestId("payees-add-check").click();
    await expect(page.getByTestId("payees-add-account-error")).toHaveText("Nomor rekening tidak terdaftar.");

    await page.getByTestId("payees-add-account").fill("7701000006");
    await page.getByTestId("payees-add-check").click();
    await page.getByTestId("payees-add-save").click();
    await expect(page.getByTestId("payees-add-nickname-error")).toHaveText("Nama panggilan wajib diisi.");
    await page.getByTestId("payees-add-nickname").fill("Mochi");
    await page.getByTestId("payees-add-save").click();
    await expect(page.getByTestId("payees-add-nickname-error")).toHaveText("Nama panggilan sudah dipakai.");
  });

  test("tambah penerima FishBank", async ({ page }) => {
    await page.getByTestId("payees-add-bank").selectOption("FISH");
    await page.getByTestId("payees-add-account").fill("8802000002");
    await page.getByTestId("payees-add-check").click();
    await expect(page.getByTestId("payees-add-owner")).toHaveText("Dori Biru");
  });

  test("ubah nama panggilan", async ({ page }) => {
    const first = page.getByTestId("payee-item").first();
    await first.getByTestId("payee-edit").click();
    await page.getByTestId("payee-edit-nickname").fill("Oyen Gendut");
    await page.getByTestId("payee-edit-save").click();
    await expect(page.getByTestId("payee-nickname").first()).toHaveText("Oyen Gendut");

    await page.getByTestId("payee-item").first().getByTestId("payee-edit").click();
    await page.getByTestId("payee-edit-nickname").fill("");
    await page.getByTestId("payee-edit-save").click();
    await expect(page.getByTestId("payee-edit-error")).toHaveText("Nama panggilan wajib diisi.");
    await page.getByTestId("payee-edit-cancel").click();
    await expect(page.getByTestId("payee-nickname").first()).toHaveText("Oyen Gendut");
  });

  test("hapus memakai dialog konfirmasi", async ({ page }) => {
    const dialog = page.getByTestId("payees-delete-dialog");
    await page.getByTestId("payee-item").nth(1).getByTestId("payee-delete").click();
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId("payees-delete-name")).toHaveText("Mochi");
    await page.getByTestId("payees-delete-cancel").click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId("payees-count")).toHaveText("3/20 penerima");

    await page.getByTestId("payee-item").nth(1).getByTestId("payee-delete").click();
    await page.getByTestId("payees-delete-confirm").click();
    await expect(page.getByTestId("payees-status")).toHaveText("Mochi dihapus dari penerima favorit.");
    await expect(page.getByTestId("payee-nickname")).toHaveText(["Oyen", "Nemo Ikan"]);
  });

  test("tombol Transfer langsung memilih penerima", async ({ page }) => {
    await page.getByTestId("payee-item").first().getByTestId("payee-transfer").click();
    await expect(page).toHaveURL(/\/akun\/transfer\?payee=pye_kimi_01/);
    await expect(page.getByTestId("transfer-step-amount")).toHaveAttribute("aria-current", "step");
    await expect(page.getByTestId("transfer-recipient-name")).toHaveText("Oyen Jingga");
    // Penerima FishBank juga bisa langsung ditransfer.
    await page.goBack();
    await page.getByTestId("payee-item").nth(2).getByTestId("payee-transfer").click();
    await expect(page.getByTestId("transfer-recipient-bank")).toHaveText("FishBank");
  });
});
