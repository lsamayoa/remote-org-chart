import { expect, test, type Page } from "@playwright/test";

/** One test for each row of the "Edge cases" table in the README, using the people in mock-remote.ts. */
test.skip(!!process.env.BASE_URL, "needs the mock API");

const chart = (page: Page) => page.getByRole("application", { name: "Organization chart" });

/** Opens someone through search, and returns their card, their details and everyone above them. */
async function open(page: Page, name: string) {
  const search = page.getByLabel("Search by name or title");
  await search.fill(name);
  await search.press("Enter");
  const details = page.getByRole("complementary", { name });
  await expect(details).toBeVisible();
  const line = details.locator("ol > li");
  return {
    card: chart(page).locator('button[aria-pressed="true"]'),
    details,
    above: async () => (await line.allInnerTexts()).slice(0, -1).map((text) => text.split("\n")[0]),
  };
}

/** The names Data health lists under a heading. */
async function listed(page: Page, title: string) {
  const button = page.getByRole("button", { name: /^Data health/ });
  if ((await button.getAttribute("aria-expanded")) === "false") await button.click();
  const group = page.getByRole("complementary", { name: "Data health" }).locator("details").filter({ has: page.locator("summary", { hasText: title }) });
  if ((await group.getAttribute("open")) === null) await group.locator("summary").click();
  await expect(group.getByRole("button").first()).toBeVisible();
  return group.locator("li button > span:first-child").allInnerTexts();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("no manager: shown directly under the company", async ({ page }) => {
  const { card, above } = await open(page, "Ines Okafor");
  await expect(card).toContainText("No manager assigned");
  expect(await above()).toEqual(["Messy Test Company"]);
  expect(await listed(page, "No manager assigned")).toEqual(["Ines Okafor", "Mia Rossi"]);
});

test("manager who isn't in Remote: shown under a card for them, without their email", async ({ page }) => {
  const { card, above } = await open(page, "Zoe Clark");
  await expect(card).toContainText("Reports to Pat Outside");
  await expect(chart(page).getByText("Manager outside Remote")).toBeVisible();
  expect(await above()).toEqual(["Messy Test Company", "Pat Outside"]);
  expect(await page.content()).not.toContain("pat@example.com");
});

for (const [name, problem, everyone] of [
  ["Aiko Mori", "Circular reporting line", ["Aiko Mori", "Rui Costa"]],
  ["Hana Novak", "Manager not found", ["Hana Novak"]],
  ["Leo Martin", "Manager is archived", ["Leo Martin"]],
] as const) {
  test(`${problem.toLowerCase()}: shown under Needs attention`, async ({ page }) => {
    const { card, details, above } = await open(page, name);
    await expect(card).toContainText("Reports to an unresolved manager");
    await expect(details).toContainText(problem);
    expect(await above()).toEqual(["Messy Test Company", "Needs attention"]);
    expect(await listed(page, problem)).toEqual(everyone);
  });
}

test("people who left can be hidden, without losing the people who report to them", async ({ page }) => {
  const total = chart(page).getByText(/^\d+ people on this chart$/);
  const everyone = parseInt(await total.innerText());

  const box = page.getByRole("checkbox", { name: "Show people who left" });
  await expect(box).toBeChecked();
  await box.uncheck();
  await expect(total).toHaveText(`${everyone - 1} people on this chart`);
  await box.check();
  await expect(total).toHaveText(`${everyone} people on this chart`);

  // The chosen person stays in view, and their card and details still name the manager who left.
  const report = await open(page, "Omar Haddad");
  await box.uncheck();
  await expect(chart(page).locator("button[aria-pressed]", { hasText: /^Mia Rossi/ })).toHaveCount(0);
  await expect(report.card).toBeInViewport();
  await expect(report.card).toContainText("Reports to Mia Rossi");
  expect(await report.above()).toEqual(["Messy Test Company", "Mia Rossi"]);

  // Choosing someone who left brings them back.
  const manager = await open(page, "Mia Rossi");
  await expect(manager.card).toContainText("Employment ended");
  await expect(box).toBeChecked();

  // Hiding them again closes their details, because their card is gone.
  await box.uncheck();
  await expect(manager.details).toHaveCount(0);
});

test("employment ended but marked active: keeps their place and team, and both are flagged", async ({ page }) => {
  const manager = await open(page, "Mia Rossi");
  await expect(manager.card).toContainText("Employment ended");
  await expect(manager.details).toContainText("Left, but status not updated");
  const report = await open(page, "Omar Haddad");
  await expect(report.details).toContainText("Reporting to someone who has left");
  expect(await report.above()).toEqual(["Messy Test Company", "Mia Rossi"]);
  expect(await listed(page, "Left, but status not updated")).toEqual(["Mia Rossi"]);
  expect(await listed(page, "Reporting to someone who has left")).toEqual(["Omar Haddad"]);
});

test("rehired with an old end date: shown as active, with no warning", async ({ page }) => {
  const { card, details } = await open(page, "Nadia Petrov");
  await expect(details.locator("dd").last()).toHaveText("Active");
  await expect(card).not.toContainText(/Employment ended|Leaving/);
  expect(await listed(page, "Left, but status not updated")).not.toContain("Nadia Petrov");
});

test("active but not started: has a badge and counts as joining", async ({ page }) => {
  const { card } = await open(page, "Sam Future");
  await expect(card).toContainText("Not started");
  // Two are joining: Sam, and Olu, who is still onboarding.
  await expect(page.getByText("16 current people, 2 joining, 1 left, 1 with unknown status.")).toBeVisible();
});

test("manager with an end date: their reports are flagged in advance", async ({ page }) => {
  const manager = await open(page, "Lena Fischer");
  await expect(manager.card).toContainText("Leaving");
  const report = await open(page, "Ivo Horvat");
  await expect(report.details).toContainText("Manager is leaving");
  expect(await listed(page, "Manager is leaving")).toEqual(["Ivo Horvat"]);
});

test("status missing or unfamiliar: badged, flagged and not counted as current", async ({ page }) => {
  const { card } = await open(page, "Nils Berg");
  await expect(card).toContainText("Status unknown");
  expect(await listed(page, "Employment status unknown")).toEqual(["Nils Berg"]);
});

test("still onboarding after the start date: flagged", async ({ page }) => {
  const { card } = await open(page, "Olu Adeyemi");
  await expect(card).toContainText("Onboarding");
  expect(await listed(page, "Start date passed, still onboarding")).toEqual(["Olu Adeyemi"]);
});

test("missing title, department or name: labelled and listed", async ({ page }) => {
  const { card, details } = await open(page, "Name missing");
  await expect(card).toContainText("No job title");
  await expect(card).toContainText("No department");
  await expect(details.getByText("Not provided")).toHaveCount(3);
  expect(await listed(page, "No job title")).toEqual(["Name missing"]);
  expect(await listed(page, "No department")).toEqual(["Name missing"]);
});

test("archived: appears nowhere, not even in the page source", async ({ page }) => {
  await page.getByLabel("Search by name or title").fill("Archived Person");
  await expect(page.getByText("No one matches that name or title.")).toBeVisible();
  expect(await (await page.request.get("/")).text()).not.toContain("Archived Person");
});

test("unreadable record: counted, and everyone else is still shown", async ({ page }) => {
  await page.getByRole("button", { name: /^Data health/ }).click();
  await expect(page.getByText("1 record was unreadable and left out of the chart.")).toBeVisible();
  await expect(chart(page).getByText("20 people on this chart", { exact: true })).toBeVisible();
});
