import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 1,
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:8080",
    headless: true,
    screenshot: "only-on-failure",
    trace: "on-first-retry",
    storageState: {
      cookies: [],
      origins: [
        {
          origin: process.env.BASE_URL ?? "http://localhost:8080",
          localStorage: [{ name: "lang", value: "en" }],
        },
      ],
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
