import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  use: { baseURL: "http://localhost:3210", launchOptions: { args: ["--use-fake-device-for-media-stream"] } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run start -- --port 3210",
    url: "http://localhost:3210",
    timeout: 30000,
    env: { APP_ACCESS_KEY: "synthetic-browser-test-access", APP_SESSION_SECRET: "synthetic-browser-test-signing-value", VERCEL: "" },
  },
});
