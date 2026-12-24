import { defineConfig, devices } from "@playwright/test";

// Set BASE_URL to run the general checks against the deployed app.
const baseURL = process.env.BASE_URL ?? "http://localhost:3100";
const outages = /outages\.spec/;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL },
  projects: [
    // Runs alone and first, because it changes what every visitor sees.
    { name: "outages", testMatch: outages, use: { ...devices["Desktop Chrome"] } },
    { name: "desktop", testIgnore: outages, dependencies: ["outages"], use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testIgnore: outages, dependencies: ["outages"], use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.BASE_URL ? undefined : [
    { command: "npx tsx e2e/mock-remote.ts", url: "http://localhost:3101/mock" },
    {
      // Builds without a token, like a deployment that cannot reach Remote. The running app then uses the mock API.
      command:
        "REMOTE_API_URL=https://gateway.remote-sandbox.com REMOTE_API_TOKEN= npm run build && npm run start -- -p 3100 > .next/e2e-server.log 2>&1",
      url: baseURL,
      timeout: 120_000,
      // Local tests never use the real token.
      env: { REMOTE_API_URL: "http://localhost:3101", REMOTE_API_TOKEN: "test-token" },
    },
  ],
});
