import { expect, PASSWORD, test, uiLogin } from "../support/fixtures";

test.describe("Masuk", () => {
  test("halaman Masuk menampilkan akun demo dan password", async ({ page }) => {
    await page.goto("/masuk");
    await expect(page).toHaveTitle(/^Masuk \|/);
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    await expect(page.getByTestId("demo-password")).toHaveText(PASSWORD);
  });

  test("username dan password wajib diisi, dengan pesan per field", async ({ page }) => {
    await page.goto("/masuk");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-username-error")).toHaveText("Username wajib diisi.");
    await expect(page.getByTestId("login-password-error")).toHaveText("Password wajib diisi.");
    await expect(page.getByLabel("Username")).toHaveAttribute("aria-invalid", "true");

    await page.getByLabel("Username").fill("kimi");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-username-error")).toHaveCount(0);
    await expect(page.getByTestId("login-password-error")).toBeVisible();
  });

  test("tombol tampilkan password", async ({ page }) => {
    await page.goto("/masuk");
    const password = page.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("type", "password");
    await page.getByTestId("login-password-toggle").click();
    await expect(password).toHaveAttribute("type", "text");
  });

  test("password salah", async ({ page }) => {
    await uiLogin(page, "kimi", "salah");
    await expect(page.getByTestId("login-error")).toHaveText("Username atau password salah.");
    await expect(page).toHaveURL(/\/masuk/);
  });

  test("kimi berhasil masuk ke beranda akun", async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page).toHaveURL(/\/akun$/);
    await expect(page.getByTestId("header-user-name")).toHaveText("Kimi Cat");
    await expect(page.getByTestId("account-balance")).toHaveText("Rp62.500.000");
    await expect(page.getByTestId("demo-banner")).toBeVisible();
  });

  test("domino ditolak: Akun terkunci", async ({ page }) => {
    await uiLogin(page, "domino");
    await expect(page.getByTestId("login-error")).toHaveText("Akun terkunci.");
  });

  test("mochi masuk dengan OTP demo", async ({ page }) => {
    await uiLogin(page, "mochi");
    await expect(page.getByTestId("otp-demo-code")).toHaveText("123456");
    await expect(page).toHaveURL(/\/masuk/);
    await page.getByTestId("otp-code").fill("123456");
    await page.getByTestId("otp-submit").click();
    await expect(page.getByTestId("header-user-name")).toHaveText("Mochi Putih");
  });

  test("mendung lambat sekitar 3 detik lalu berhasil", async ({ page }) => {
    await uiLogin(page, "mendung");
    await expect(page.getByTestId("login-submit")).toBeDisabled();
    await expect(page.getByTestId("header-user-name")).toHaveText("Mendung Kelabu", { timeout: 15_000 });
    await expect(page.getByTestId("header-avatar")).toHaveAttribute("src", /mendung\.webp/);
  });

  test("3 kali password salah mengunci login 5 menit", async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel("Username").fill("kimi");
    for (let i = 0; i < 3; i++) {
      await page.getByLabel("Password", { exact: true }).fill("salah");
      await page.getByTestId("login-submit").click();
      await expect(page.getByTestId("login-submit")).toBeEnabled();
    }
    await expect(page.getByTestId("login-error")).toContainText("dikunci selama 5 menit");

    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-error")).toContainText("dikunci selama 5 menit");
  });

  test("halaman akun tanpa login diarahkan ke Masuk", async ({ page }) => {
    await page.goto("/akun/pengaturan");
    await expect(page).toHaveURL(/\/masuk$/);
  });
});
