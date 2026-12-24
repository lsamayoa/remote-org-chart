import { defineConfig, devices } from "@playwright/test";

// Set BASE_URL to run the general checks against the deployed app.
const baseURL = process.env.BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.BASE_URL ? undefined : [
    { command: "npx tsx e2e/mock-remote.ts", url: "http://localhost:3101/health" },
    {
      command: "npm run build && npm run start -- -p 3100",
      url: baseURL,
      timeout: 120_000,
      // Local tests never use the real token. A new address per run avoids data cached by the last one.
      env: { REMOTE_API_URL: `http://localhost:3101/${Date.now()}`, REMOTE_API_TOKEN: "test-token" },
    },
  ],
});
