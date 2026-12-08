import { expect, PASSWORD, test, uiLogin } from "../support/fixtures";

const BELAJAR = "https://belajarautomation.vercel.app/";

test.describe("Dokumentasi API (Tahap 4)", () => {
  test("Swagger UI menampilkan semua endpoint dari OpenAPI", async ({ page }) => {
    await page.goto("/api/docs");
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    // Satu blok per operasi di spesifikasi.
    const spec = await (await page.request.get("/api/openapi.json")).json();
    const operationCount = Object.values(spec.paths as Record<string, object>).reduce((n, ops) => n + Object.keys(ops).length, 0);
    await expect(page.getByTestId("swagger-ui").locator(".opblock")).toHaveCount(operationCount);
    await expect(page.getByTestId("swagger-ui")).toContainText("MeowBank API");
    await expect(page.getByTestId("swagger-ui")).toContainText("/transfers");
    await expect(page.getByTestId("api-docs-openapi-link")).toHaveAttribute("href", "/api/openapi.json");
  });

  test("coba login langsung dari Swagger UI", async ({ page }) => {
    await page.goto("/api/docs");
    const login = page.locator("#operations-Auth-post_auth_login");
    await login.locator(".opblock-summary").click();
    await login.getByRole("button", { name: "Try it out" }).click();
    await login.locator("textarea.body-param__text").fill(JSON.stringify({ username: "kimi", password: PASSWORD }));
    await login.getByRole("button", { name: "Execute" }).click();
    await expect(login.locator(".live-responses-table tbody .response-col_status").first()).toHaveText("200");
    await expect(login.locator(".live-responses-table")).toContainText("Kimi Cat");
  });
});

test.describe("Integrasi belajarautomation (Tahap 6)", () => {
  test("halaman Skenario Latihan dengan id tetap dan anchor", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-scenarios").click();
    await expect(page).toHaveURL(/\/latihan$/);
    await expect(page).toHaveTitle(/^Skenario Latihan \|/);
    const cards = page.getByTestId("scenario-card");
    await expect(cards).toHaveCount(12);
    await expect(cards.first()).toHaveAttribute("data-scenario-id", "SKN-01");
    await expect(cards.last()).toHaveAttribute("data-scenario-id", "SKN-12");
  });

  test("tautan langsung ke satu skenario (dipakai lesson belajarautomation)", async ({ page }) => {
    await page.goto("/latihan#skn-10");
    const card = page.locator("#skn-10");
    await expect(card).toHaveAttribute("data-scenario-id", "SKN-10");
    await expect(card).toBeInViewport();
    await expect(card).toContainText("Idempotensi");
  });

  test("materi terkait menautkan ke belajarautomation di tab baru", async ({ page }) => {
    await page.goto("/");
    const links = page.getByTestId("related-learning").getByTestId("related-learning-link");
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("href", new RegExp(`^${BELAJAR}learn/`));
      await expect(link).toHaveAttribute("target", "_blank");
    }
  });

  test("materi terkait sesuai halaman setelah login", async ({ page }) => {
    await uiLogin(page, "kimi");
    await expect(page.getByTestId("header-user-name")).toBeVisible();
    const expected: [string, string][] = [
      ["nav-transfer", "test-design"],
      ["nav-mutasi", "playwright"],
      ["nav-penerima", "api-automation"],
      ["nav-mode-latihan", "bug-reporting"],
    ];
    for (const [nav, learningId] of expected) {
      await page.getByTestId(nav).click();
      await expect(page.getByTestId("related-learning").locator(`[data-learning-id="${learningId}"]`)).toBeVisible();
    }
  });
});
