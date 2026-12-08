import { expect, test } from "../support/fixtures";

const DEMO_LABEL = "Bank demo untuk latihan testing";

test.describe("Beranda publik", () => {
  test("menampilkan penanda demo di halaman dan judul tab", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(new RegExp(DEMO_LABEL));
    await expect(page.getByTestId("demo-banner")).toContainText(DEMO_LABEL);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("menampilkan semua akun demo beserta password", async ({ page }) => {
    await page.goto("/");
    const table = page.getByTestId("demo-accounts");
    await expect(table.getByRole("row")).toHaveCount(6); // 1 baris judul + 5 akun
    for (const username of ["kimi", "oyen", "mochi", "domino", "mendung"]) {
      await expect(page.getByTestId(`demo-account-${username}`)).toBeVisible();
    }
    await expect(page.getByTestId("demo-password")).toHaveText("meow123");
  });

  test("menautkan ke dokumentasi API, halaman Masuk, dan belajarautomation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("home-belajarautomation")).toHaveAttribute("href", "https://belajarautomation.vercel.app/");
    await page.getByTestId("home-api-docs").click();
    await expect(page).toHaveURL(/\/api\/docs$/);
    await expect(page.getByTestId("api-docs-title")).toBeVisible();
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(`Dokumentasi API.*${DEMO_LABEL}`));

    await page.getByTestId("nav-login").click();
    await expect(page).toHaveURL(/\/masuk$/);
  });

  test("halaman yang tidak ada tetap menampilkan penanda demo", async ({ page }) => {
    const response = await page.goto("/tidak-ada");
    expect(response?.status()).toBe(404);
    await expect(page.getByTestId("not-found-title")).toBeVisible();
    await expect(page.getByTestId("demo-banner")).toBeVisible();
  });
});
