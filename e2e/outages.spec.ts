import { readFileSync } from "node:fs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import type { Call, Fault } from "./mock-remote";

/**
 * The "When Remote fails" table in the README. Each test gives the mock API a fault, makes Next.js
 * rebuild the page now instead of in five minutes, then checks what a visitor gets.
 */
test.skip(!!process.env.BASE_URL, "needs the mock API");
test.describe.configure({ mode: "serial" });

const MOCK = "http://localhost:3101/mock";

/** Next.js accepts this header only with the secret ID from its own build. */
async function rebuildDuring(request: APIRequestContext, fault: Fault) {
  await request.get(`${MOCK}?fault=${fault}`);
  const { preview } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
  const response = await request.get("/", { headers: { "x-prerender-revalidate": preview.previewModeId }, timeout: 60_000 });
  const calls: Call[] = await (await request.get(MOCK)).json();
  await request.get(`${MOCK}?fault=none`);
  const times = (to: Call["to"]) => calls.filter((call) => call.to === to).map((call) => call.at);
  const count = (to: Call["to"]) => times(to).length;
  const wait = (to: Call["to"]) => times(to)[1] - times(to)[0];
  return { ok: response.ok(), count, wait };
}

/** When the data on the page was fetched, to the millisecond. */
const fetchedAt = async (request: APIRequestContext) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
  return (await response.text()).match(/fetchedAt\\?":\\?"([^"\\]+)/)![1];
};

test("a build that cannot reach Remote shows the saved copy with a notice", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("so this is a saved copy")).toBeVisible();
  await expect(page.getByText(/Saved copy from .+ UTC/)).toBeVisible();
  await expect(page.getByText("Updated from Remote")).toHaveCount(0);
});

test("live data replaces the saved copy, after a server error and a rate limit", async ({ page, request }) => {
  const { ok, count, wait } = await rebuildDuring(request, "error-then-rate-limit");
  expect(ok).toBe(true);
  expect([count("identity"), count("page 1"), count("page 2")]).toEqual([1, 2, 2]);
  expect(wait("page 2"), "waits as long as Remote asks").toBeGreaterThanOrEqual(890);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Messy Test Company" })).toBeVisible();
  await expect(page.getByText("Updated from Remote")).toBeVisible();
  await expect(page.getByText("saved copy")).toHaveCount(0);
});

test("a dropped connection and a cut-off reply are tried again", async ({ request }) => {
  const before = await fetchedAt(request);
  const { ok, count } = await rebuildDuring(request, "dropped-then-cut-off");
  expect(ok).toBe(true);
  expect([count("page 1"), count("page 2")]).toEqual([2, 2]);
  expect(await fetchedAt(request) > before).toBe(true);
});

test("a call without an answer times out, and a long rate limit waits 10 seconds at most", async ({ request }) => {
  test.setTimeout(60_000);
  const { ok, wait } = await rebuildDuring(request, "silent-and-long-limit");
  expect(ok).toBe(true);
  expect(wait("identity")).toBeGreaterThan(14_900);
  expect(wait("identity")).toBeLessThan(18_000);
  expect(wait("page 1")).toBeGreaterThan(9_900);
  expect(wait("page 1")).toBeLessThan(12_000);
});

const failures: [Fault, string, Partial<Record<Call["to"], number>>][] = [
  ["down", "Remote is down, after 3 tries", { identity: 3, "page 1": 3 }],
  ["rejected-token", "the token is rejected, without trying again", { identity: 1, "page 1": 1 }],
  ["not-found", "an address is not found, without trying again", { identity: 1, "page 1": 1 }],
  ["second-page-down", "only one page of people fails", { "page 1": 1, "page 2": 3 }],
  ["repeating-pages", "the pages repeat", { "page 1": 1, "page 2": 1 }],
  ["endless-pages", "the pages never end", { "page 1": 1, "page 2": 200 }],
  ["new-format", "the response format changes", { "page 1": 1 }],
];
for (const [fault, reason, expected] of failures) {
  test(`the last good page stays up when ${reason}`, async ({ page, request }) => {
    const before = await fetchedAt(request);
    const { ok, count } = await rebuildDuring(request, fault);
    expect(ok, "the rebuild fails").toBe(false);
    for (const [to, times] of Object.entries(expected)) expect(count(to as Call["to"]), to).toBe(times);

    expect(await fetchedAt(request)).toBe(before);
    await page.goto("/");
    await expect(page.getByText("16 current people, 2 joining, 1 left, 1 with unknown status. Updated from Remote")).toBeVisible();
  });
}

test("the log names the failures, but holds no token or response data", () => {
  const log = readFileSync(".next/e2e-server.log", "utf8");
  expect(log).toMatch(/Remote API \S+ failed \(503\)/);
  expect(log).not.toContain("SECRET-IBAN");
  expect(log).not.toContain("test-token");
});

test("the page updates again once Remote is back", async ({ request }) => {
  const before = await fetchedAt(request);
  expect((await rebuildDuring(request, "none")).ok).toBe(true);
  expect(await fetchedAt(request) > before).toBe(true);
});
