import { expect, test } from "@playwright/test";

/** Uses whatever people the API returns, so it holds for live data and for the saved copy. */
test("explore the chart, a person and the data health list", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");

  const chart = page.getByRole("application", { name: "Organization chart" });
  await expect(chart.getByRole("button", { name: /^Collapse .+ people$/ }).first()).toBeVisible();

  // React Flow brings its own English labels, so this shows that ours replace them.
  for (const name of ["Zoom in", "Zoom out", "Fit to screen"]) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();

  await page.getByRole("button", { name: /^Data health/ }).click();
  const health = page.getByRole("complementary", { name: "Data health" });
  const person = health.locator("details[open] li button").first();
  const name = await person.locator("span").first().innerText();
  await person.click();

  // Choosing someone opens their branch and shows their reporting line.
  const details = page.getByRole("complementary", { name });
  await expect(details.getByRole("heading", { name: "Reporting line" })).toBeVisible();
  await expect(chart.locator('button[aria-pressed="true"]')).toContainText(name);
  await details.getByRole("button", { name: "Close" }).click();

  await page.getByLabel("Search by name or title").fill(name);
  await page.getByLabel("Search by name or title").press("Enter");
  await expect(details).toBeVisible();
  expect(errors).toEqual([]);
});

test("filtering by department shows only people in it", async ({ page }) => {
  await page.goto("/");
  const filter = page.getByLabel("Filter by department");
  await filter.selectOption({ index: 1 });
  const department = await filter.inputValue();
  const chart = page.getByRole("application", { name: "Organization chart" });
  const people = chart.locator("button[aria-pressed]");
  await expect(chart.getByRole("button", { name: /^(Expand|Collapse)/ })).toHaveCount(0);
  await expect(people.first()).toBeVisible();
  // Cards that are leaving are gone once everyone left on the chart is in the department.
  await expect(people.filter({ hasNotText: department })).toHaveCount(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`opening a team keeps its card in place (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    const chart = page.getByRole("application", { name: "Organization chart" });
    // Brings every card on screen, because on a phone the first closed team can be outside it.
    await page.getByRole("button", { name: "Fit to screen" }).click();
    const name = await chart.getByRole("button", { name: /^Expand / }).first().getAttribute("aria-label");
    const toggle = chart.getByRole("button", { name: name!.replace("Expand ", "") });
    // The view may still be zooming out, so wait until the card has stopped moving.
    let before = (await toggle.boundingBox())!;
    await expect(async () => {
      const previous = before;
      await page.waitForTimeout(150);
      before = (await toggle.boundingBox())!;
      expect(before).toEqual(previous);
    }).toPass({ timeout: 5_000 });
    const cards = await chart.locator("button[aria-pressed]").count();

    // Measure on every frame, so a jump during the transition is caught too.
    const { drift, fewestLines } = await toggle.evaluate(async (button: HTMLElement) => {
      const start = button.getBoundingClientRect();
      const lines = () => document.querySelectorAll(".react-flow__edge-path").length;
      let furthest = 0;
      let fewest = lines();
      button.click();
      for (const end = performance.now() + 600; performance.now() < end; ) {
        await new Promise(requestAnimationFrame);
        const now = button.getBoundingClientRect();
        furthest = Math.max(furthest, Math.abs(now.x - start.x), Math.abs(now.y - start.y));
        fewest = Math.min(fewest, lines());
      }
      return { drift: furthest, fewestLines: fewest };
    });
    expect(drift).toBeLessThan(1);
    expect(fewestLines, "connector lines stay visible while cards move").toBeGreaterThan(0);
    expect((await toggle.boundingBox())!.x).toBeCloseTo(before.x, 0);

    await toggle.click();
    await expect(chart.locator("button[aria-pressed]")).toHaveCount(cards);
  });
}
