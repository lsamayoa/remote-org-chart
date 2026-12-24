import { expect, test, type Page } from "@playwright/test";

/** These rely on the exact people in mock-remote.ts, so they cannot run against a deployed app. */
test.skip(!!process.env.BASE_URL, "needs the mock API");

const chart = (page: Page) => page.getByRole("application", { name: "Organization chart" });
const search = (page: Page) => page.getByLabel("Search by name or title");
const open = async (page: Page, name: string) => {
  await search(page).fill(name);
  await search(page).press("Enter");
  return page.getByRole("complementary", { name });
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("live data loads although Remote first failed and then limited requests", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Messy Test Company" })).toBeVisible();
  await expect(page.getByText("Updated from Remote")).toBeVisible();
  await expect(page.getByText("saved copy")).toHaveCount(0);
});

test("every broken reporting line is listed and explained", async ({ page }) => {
  await page.getByRole("button", { name: /^Data health/ }).click();
  const health = page.getByRole("complementary", { name: "Data health" });
  await expect(health).toContainText("1 record was unreadable");
  for (const title of ["Reporting to someone who has left (1)", "Circular reporting line (2)", "Manager not found (1)", "Manager is archived (1)"]) {
    await expect(health.locator("summary", { hasText: title })).toBeVisible();
  }
});

test("someone in a reporting loop can still be found and opened", async ({ page }) => {
  const details = await open(page, "Aiko Mori");
  await expect(details).toContainText("Circular reporting line");
  await expect(details.getByRole("listitem").filter({ hasText: "Needs attention" })).toBeVisible();
  await expect(chart(page).locator('button[aria-pressed="true"]')).toContainText("Reports to an unresolved manager");
});

test("a manager outside Remote appears by name, without their email", async ({ page }) => {
  const details = await open(page, "Zoe Clark");
  await expect(details).toContainText("Pat Outside");
  expect(await page.content()).not.toContain("pat@example.com");
});

test("a person with no name, title or department is still usable", async ({ page }) => {
  const details = await open(page, "Name missing");
  await expect(details.getByText("Not provided")).toHaveCount(3);
});

test("search ignores accents in both directions", async ({ page }) => {
  for (const query of ["tomas vidal", "TOMÁS", "Príya"]) {
    await search(page).fill(query);
    await expect(page.getByText("1 found")).toBeVisible();
  }
});

test("someone can be found by preferred name or full name", async ({ page }) => {
  for (const query of ["KB Mensah", "Kofi"]) {
    await search(page).fill(query);
    await search(page).press("Enter");
    await expect(page.getByRole("complementary", { name: "KB Mensah" })).toContainText("Kofi Mensah");
  }
});

test("a search without results says so, and Enter does nothing", async ({ page }) => {
  for (const query of ["nobody by this name", "Archived Person", "((("]) {
    await search(page).fill(query);
    await expect(page.getByText("No one matches that name or title.")).toBeVisible();
    await search(page).press("Enter");
    await expect(page.getByRole("complementary")).toHaveCount(0);
  }
  await search(page).press("Escape");
  await expect(search(page)).toHaveValue("");
});

test("choosing someone hidden by the department filter clears the filter", async ({ page }) => {
  const filter = page.getByLabel("Filter by department");
  await filter.selectOption("Operations");
  await expect(await open(page, "Priya Nair")).toBeVisible();
  await expect(filter).toHaveValue("");
  await expect(chart(page).locator('button[aria-pressed="true"]')).toContainText("Priya Nair");
});

test("old data gets a warning, and fresh data does not", async ({ page }) => {
  const warning = page.getByText("This data is more than 15 minutes old.");
  await expect(warning).toHaveCount(0);
  await page.clock.setFixedTime(Date.now() + 60 * 60_000);
  await page.reload();
  // The page first asks for newer data twice, about 14 seconds in all.
  await expect(warning).toBeVisible({ timeout: 25_000 });
});

test("panels can be used and closed with the keyboard alone", async ({ page }) => {
  const details = await open(page, "Priya Nair");
  await expect(details.getByRole("heading", { name: "Priya Nair" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);
  await expect(chart(page).getByRole("button", { name: /^Priya Nair/ })).toBeFocused();

  const button = page.getByRole("button", { name: /^Data health/ });
  await button.press("Enter");
  await expect(page.getByRole("heading", { name: "Data health" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
});
