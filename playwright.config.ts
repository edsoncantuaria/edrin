import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const PORT = 3200;
const DB = resolve("data/e2e.db");
const OUTBOX = resolve("data/e2e-outbox.log");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: "disabled" } },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, channel: "chrome", locale: "pt-BR", timezoneId: "America/Sao_Paulo", trace: "retain-on-failure" },
  webServer: {
    command: "rm -f data/e2e.db data/e2e.db-wal data/e2e.db-shm data/e2e-outbox.log && node .next/standalone/server.js",
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { PORT: String(PORT), HOSTNAME: "127.0.0.1", BRIO_DB: DB, BRIO_SECRET: "e2e-secret-not-for-production-00", NODE_ENV: "production", BRIO_LIMIT_LOGIN: "1000", BRIO_LIMIT_SIGNUP: "1000", BRIO_LIMIT_PUBLIC: "5000", BRIO_LIMIT_ACCESS: "1000", BRIO_OUTBOX: OUTBOX, BRIO_MAIL_LOG: "1", BRIO_BASE_URL: `http://127.0.0.1:${PORT}` },
  },
  snapshotPathTemplate: "{testDir}/__screenshots__/{projectName}/{arg}{ext}",
  projects: [
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile-390", use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
});
