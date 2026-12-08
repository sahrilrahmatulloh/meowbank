import { expect, test, uiLogin } from "../support/fixtures";

const PAGES = [
  { testId: "nav-transfer", path: "/akun/transfer", title: "Transfer" },
  { testId: "nav-mutasi", path: "/akun/mutasi", title: "Mutasi" },
  { testId: "nav-penerima", path: "/akun/penerima", title: "Penerima Favorit" },
  { testId: "nav-mode-latihan", path: "/akun/mode-latihan", title: "Mode Latihan" },
];

test.describe("Kerangka setelah login", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page).toHaveURL(/\/akun$/);
  });

  test("navigasi ke halaman yang belum dibangun menampilkan Segera hadir", async ({ page }) => {
    for (const item of PAGES) {
      await page.getByTestId(item.testId).click();
      await expect(page).toHaveURL(new RegExp(`${item.path}$`));
      await expect(page.getByTestId("page-title")).toHaveText(item.title);
      await expect(page.getByTestId("coming-soon")).toContainText("Segera hadir");
      await expect(page.getByTestId(item.testId)).toHaveAttribute("aria-current", "page");
    }
    await page.getByTestId("nav-beranda").click();
    await expect(page.getByTestId("account-name")).toHaveText("Kimi Cat");
  });

  test("profil tampil di Pengaturan", async ({ page }) => {
    await page.getByTestId("nav-pengaturan").click();
    await expect(page.getByTestId("profile-name")).toHaveText("Kimi Cat");
    await expect(page.getByTestId("profile-account-number")).toHaveText("7701000001");
    await expect(page.getByTestId("profile-email")).toHaveText("kimi@meowbank.test");
    await expect(page.getByTestId("sandbox-seed-version")).toHaveText("1.0.0");
    await expect(page.getByTestId("sandbox-expires-at")).toContainText(/\d{4} pukul \d{2}\.\d{2} WIB/);
  });

  test("tombol reset di Pengaturan mengembalikan data awal", async ({ page }) => {
    await page.getByTestId("nav-pengaturan").click();
    await page.getByTestId("settings-reset").click();
    await expect(page.getByTestId("settings-reset-status")).toHaveText("Data sandbox sudah dikembalikan ke kondisi awal.");
    await expect(page.getByTestId("profile-name")).toHaveText("Kimi Cat");
  });

  test("Keluar kembali ke halaman Masuk dan sesi tidak berlaku lagi", async ({ page }) => {
    await page.getByTestId("header-logout").click();
    await expect(page).toHaveURL(/\/masuk\?keluar=1$/);
    await expect(page.getByTestId("login-notice")).toContainText("sudah keluar");
    await page.goto("/akun");
    await expect(page).toHaveURL(/\/masuk$/);
  });
});

test("sesi berakhir setelah 30 menit tanpa aktivitas", async ({ page }) => {
  await page.clock.install();
  await uiLogin(page, "kimi");
  await expect(page.getByTestId("header-user-name")).toBeVisible();

  await page.clock.fastForward("30:01");
  await expect(page).toHaveURL(/\/masuk\?sesi=berakhir$/);
  await expect(page.getByTestId("login-notice")).toContainText("Sesi kamu berakhir");

  // Sesi di server juga sudah tidak berlaku.
  await page.goto("/akun");
  await expect(page).toHaveURL(/\/masuk/);
});

test("sesi yang kedaluwarsa di server mengarahkan ke Masuk dengan pesan", async ({ page }) => {
  await uiLogin(page, "kimi");
  await expect(page.getByTestId("header-user-name")).toBeVisible();
  // Memajukan waktu sesi di server lewat hook test, memakai cookie sesi browser ini.
  const hook = await page.request.post("/api/test-hooks", { data: { action: "expire-session" } });
  expect(hook.status()).toBe(200);
  await page.goto("/akun/pengaturan");
  await expect(page).toHaveURL(/\/masuk\?sesi=berakhir$/);
  await expect(page.getByTestId("login-notice")).toContainText("Sesi kamu berakhir");
});

test("reset di Pengaturan membuka kunci login akun lain di sesi browser yang sama", async ({ page }) => {
  await page.goto("/masuk");
  await page.getByLabel("Username").fill("oyen");
  for (let i = 0; i < 3; i++) {
    await page.getByLabel("Password", { exact: true }).fill("salah");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-submit")).toBeEnabled();
  }
  await expect(page.getByTestId("login-error")).toContainText("dikunci");

  await uiLogin(page, "kimi");
  await page.getByTestId("nav-pengaturan").click();
  await page.getByTestId("settings-reset").click();
  await expect(page.getByTestId("settings-reset-status")).toBeVisible();
  await page.getByTestId("header-logout").click();
  await expect(page).toHaveURL(/\/masuk\?keluar=1$/);

  await uiLogin(page, "oyen");
  await expect(page.getByTestId("header-user-name")).toHaveText("Oyen Jingga");
});
