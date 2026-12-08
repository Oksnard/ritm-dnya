import { defineConfig } from "@playwright/test";
const baseURL = process.env.APP_URL ?? "http://127.0.0.1:8186";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(baseURL).hostname))
  throw Error("Use a local test server.");
export default defineConfig({
  testDir: "tests",
  testMatch: "ui.spec.cjs",
  workers: 1,
  fullyParallel: false,
  timeout: 150_000,
  use: {
    baseURL,
    headless: true,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    actionTimeout: 6500,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...(process.env.BROWSER_PATH
      ? { launchOptions: { executablePath: process.env.BROWSER_PATH } }
      : process.platform === "win32"
        ? { channel: "msedge" }
        : {}),
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  webServer: process.env.APP_URL
    ? undefined
    : {
        command: "node dist/runtime/server/main.js --offline --port 8186",
        url: baseURL,
        reuseExistingServer: false,
      },
});
