import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
// Port khusus test agar tidak bentrok dengan `npm run dev` di 3000.
const port = process.env.TEST_PORT ?? "3210";
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 2 : undefined,
  reporter: [["html", { open: "never" }], ["list"], ...(isCI ? ([["github"]] as const) : [])],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    // Test API murni, tanpa browser.
    { name: "api", testDir: "tests/api" },
    { name: "desktop-chromium", testDir: "tests/e2e", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", testDir: "tests/e2e", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: baseURL,
    // Sandbox di memori: test tidak butuh jaringan atau token Upstash.
    // Hook test hanya aktif di kombinasi ini (lihat lib/server/store.ts).
    env: {
      PORT: port,
      SANDBOX_STORE: "memory",
      // Jeda buatan per operasi penyimpanan, meniru jaringan Upstash, agar race condition terlihat di test (AUD-03).
      SANDBOX_STORE_LATENCY_MS: "5",
      ENABLE_TEST_HOOKS: "1",
      // Setiap test memakai IP sendiri (tests/support/fixtures.ts); batas dinaikkan untuk test yang banyak memanggil API.
      RATE_LIMIT_PER_MINUTE: "300",
    },
    reuseExistingServer: !isCI,
    timeout: 5 * 60 * 1000,
  },
});
