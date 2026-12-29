import { defineConfig } from "@playwright/test";

/** Runs the production build against the local stack. Start `npm run local` and `npm run local:build` first.
 * The server reads .env.example, never .env.local, so a test cannot reach the live store. */
export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/setup.ts",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 2,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3000", channel: process.env.CI ? undefined : "msedge", trace: "retain-on-failure" },
  webServer: {
    command: "node -e \"fs.rmSync('.next/cache/fetch-cache',{recursive:true,force:true})\" && node --env-file=.env.example node_modules/next/dist/bin/next start -p 3000", url: "http://localhost:3000/robots.txt", reuseExistingServer: false,
    env: { RAZORPAY_KEY_ID: "rzp_test_local", RAZORPAY_KEY_SECRET: "local-key-secret", RAZORPAY_WEBHOOK_SECRET: "local-hook-secret", RAZORPAY_API_BASE: "http://127.0.0.1:4010" },
  },
});
