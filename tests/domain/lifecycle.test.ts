import { describe, expect, it } from "vitest";
import type { Lifecycle } from "@/lib/org/types";
import { lifecycleOf } from "@/lib/remote/project";
import { TODAY } from "./people";

describe("lifecycleOf", () => {
  it.each([
    ["active", "onboarded", null, "active"],
    ["active", "onboarded", "2026-07-01", "leaving"],
    ["active", "offboarded", "2026-01-01", "offboarded"],
    ["active", "onboarded", "2026-01-01", "offboarded"],
    ["offboarding", null, null, "leaving"],
    ["invited", "employee_self_enrollment", null, "onboarding"],
    ["archived", "offboarded", null, "archived"],
  ])("%s / %s / %s is %s", (status, employment_lifecycle_stage, termination_date, expected) => {
    expect(lifecycleOf({ status, employment_lifecycle_stage, termination_date, provisional_start_date: null }, TODAY)).toBe(expected);
  });
});

describe("awkward employment dates and statuses", () => {
  const status = (fields: Partial<Parameters<typeof lifecycleOf>[0]>) =>
    lifecycleOf({ status: "active", employment_lifecycle_stage: "onboarded", provisional_start_date: null, termination_date: null, ...fields }, TODAY);

  it.each<[string, Parameters<typeof status>[0], Lifecycle]>([
    ["counts the last working day as still employed", { termination_date: TODAY }, "leaving"],
    ["ends employment the day after", { termination_date: "2026-06-14" }, "offboarded"],
    ["ignores an end date from before a rehire", { provisional_start_date: "2026-01-01", termination_date: "2024-01-01" }, "active"],
    ["treats a rehire with a future start as not started", { provisional_start_date: "2026-07-01", termination_date: "2024-01-01" }, "upcoming"],
    ["trusts the offboarded stage over an old end date", { employment_lifecycle_stage: "offboarded", provisional_start_date: "2026-01-01", termination_date: "2024-01-01" }, "offboarded"],
    ["hides deleted records", { status: "deleted" }, "archived"],
    ["keeps a status it does not know on the chart", { status: "something_new" }, "onboarding"],
    ["keeps a missing status on the chart", { status: null }, "onboarding"],
    ["counts the first day as started", { provisional_start_date: TODAY }, "active"],
    ["waits for the first day", { provisional_start_date: "2026-06-16" }, "upcoming"],
    ["keeps the end date when it equals the start date", { provisional_start_date: "2026-01-01", termination_date: "2026-01-01" }, "offboarded"],
    ["shows someone with a planned end who has not started as not started", { provisional_start_date: "2026-07-01", termination_date: "2026-12-31" }, "upcoming"],
    ["treats offboarding with a past end date as left", { status: "offboarding", termination_date: "2026-06-14" }, "offboarded"],
  ])("%s", (_, fields, expected) => expect(status(fields)).toBe(expected));
});
