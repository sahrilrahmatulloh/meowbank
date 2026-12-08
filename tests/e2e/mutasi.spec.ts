import { expect, test, uiLogin } from "../support/fixtures";

const wibDaysAgo = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86_400_000).toISOString().slice(0, 10);

test.describe("Mutasi", () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    await page.getByTestId("nav-mutasi").click();
    await expect(page.getByTestId("page-title")).toHaveText("Mutasi");
  });

  test("10 baris per halaman dengan pagination", async ({ page }) => {
    await expect(page.getByTestId("mutasi-total")).toHaveText("40 transaksi");
    await expect(page.getByTestId("mutasi-row")).toHaveCount(10);
    await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 1 dari 4");
    await expect(page.getByTestId("mutasi-prev")).toHaveCount(0);

    const firstRef = await page.getByTestId("mutasi-reference").first().textContent();
    await page.getByTestId("mutasi-next").click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 2 dari 4");
    await expect(page.getByTestId("mutasi-reference").first()).not.toHaveText(firstRef!);

    await page.getByTestId("mutasi-next").click();
    await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 3 dari 4");
    await page.getByTestId("mutasi-next").click();
    await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 4 dari 4");
    await expect(page.getByTestId("mutasi-next")).toHaveCount(0);
    await page.getByTestId("mutasi-prev").click();
    await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 3 dari 4");
  });

  test("kolom tanggal, nominal +/-, saldo akhir, dan referensi", async ({ page }) => {
    const row = page.getByTestId("mutasi-row").first();
    await expect(row.getByTestId("mutasi-date")).toHaveText(/^\d{1,2} \w{3} \d{4}, \d{2}\.\d{2}$/);
    await expect(row.getByTestId("mutasi-amount")).toHaveText(/[+-]Rp[\d.]+/);
    await expect(row.getByTestId("mutasi-balance")).toHaveText("Rp62.500.000");
    await expect(row.getByTestId("mutasi-reference")).toHaveText(/^MB\d{10}$/);
  });

  test("filter jenis masuk", async ({ page }) => {
    await page.getByTestId("mutasi-filter-type").selectOption("credit");
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page).toHaveURL(/type=credit/);
    const rows = page.getByTestId("mutasi-row");
    await expect(rows.first()).toBeVisible();
    for (const type of await rows.evaluateAll((els) => els.map((el) => el.getAttribute("data-type")))) {
      expect(type).toBe("credit");
    }
    await page.getByTestId("mutasi-filter-reset").click();
    await expect(page.getByTestId("mutasi-total")).toHaveText("40 transaksi");
  });

  test("pencarian keterangan", async ({ page }) => {
    await page.getByTestId("mutasi-filter-q").fill("gaji");
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page.getByTestId("mutasi-total")).toHaveText("3 transaksi");
    await expect(page.getByTestId("mutasi-filter-q")).toHaveValue("gaji");
  });

  test("tidak ada hasil", async ({ page }) => {
    await page.getByTestId("mutasi-filter-q").fill("tidak-ada-yang-cocok");
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page.getByTestId("mutasi-empty")).toBeVisible();
    await expect(page.getByTestId("mutasi-page-info")).toHaveText("Halaman 1 dari 1");
  });

  test("filter rentang tanggal dan filter tetap ada saat pindah halaman", async ({ page }) => {
    await page.getByTestId("mutasi-filter-from").fill(wibDaysAgo(60));
    await page.getByTestId("mutasi-filter-to").fill(wibDaysAgo(0));
    await page.getByTestId("mutasi-filter-submit").click();
    const total = Number((await page.getByTestId("mutasi-total").textContent())!.split(" ")[0]);
    expect(total).toBeGreaterThan(10);
    expect(total).toBeLessThan(40);
    await page.getByTestId("mutasi-next").click();
    await expect(page).toHaveURL(new RegExp(`from=${wibDaysAgo(60)}.*page=2`));
    await expect(page.getByTestId("mutasi-total")).toHaveText(`${total} transaksi`);
  });

  test("rentang lebih dari 90 hari dan tanggal terbalik ditolak", async ({ page }) => {
    await page.getByTestId("mutasi-filter-from").fill(wibDaysAgo(100));
    await page.getByTestId("mutasi-filter-to").fill(wibDaysAgo(0));
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page.getByTestId("mutasi-to-error")).toHaveText("Rentang tanggal maksimal 90 hari.");
    await expect(page.getByTestId("mutasi-row")).toHaveCount(0);

    await page.getByTestId("mutasi-filter-from").fill(wibDaysAgo(1));
    await page.getByTestId("mutasi-filter-to").fill(wibDaysAgo(5));
    await page.getByTestId("mutasi-filter-submit").click();
    await expect(page.getByTestId("mutasi-from-error")).toHaveText("Tanggal awal tidak boleh setelah tanggal akhir.");
  });
});
