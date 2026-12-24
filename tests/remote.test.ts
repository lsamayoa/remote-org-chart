import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOrgData } from "@/lib/remote/client";
import { lifecycleOf, projectEmployments } from "@/lib/remote/project";

const TODAY = "2026-06-15";

describe("projectEmployments", () => {
  it("passes on chart fields only", () => {
    const { people } = projectEmployments([
      { id: "1", full_name: "Ana", manager: "Pat", manager_email: "pat@example.com", bank_account_details: { iban: "X" }, personal_email: "ana@example.com", personal_details: { full_preferred_name: "Annie", date_of_birth: "1990-01-01" } },
    ], TODAY);
    expect(Object.keys(people[0]).sort()).toEqual(["country", "department", "fullName", "id", "lifecycle", "manager", "name", "startOverdue", "title"]);
    expect(JSON.stringify(people)).not.toContain("example.com");
    expect(JSON.stringify(people)).not.toContain("1990");
  });

  it("uses the preferred name, and keeps the full name when it differs", () => {
    const { people } = projectEmployments([
      { id: "1", full_name: "Jennifer Miller", personal_details: { full_preferred_name: "Jen Miller" } },
      { id: "2", full_name: "Ana", personal_details: { full_preferred_name: "Ana" } },
      { id: "3", full_name: "Rui", personal_details: { full_preferred_name: " " } },
      { id: "4", full_name: "Mia", personal_details: null },
      { id: "5", full_name: "Leo", personal_details: "broken" },
    ], TODAY);
    expect(people.map((p) => [p.name, p.fullName])).toEqual([["Jen Miller", "Jennifer Miller"], ["Ana", null], ["Rui", null], ["Mia", null], ["Leo", null]]);
  });

  it("separates no manager, internal managers and external managers", () => {
    const { people } = projectEmployments([
      { id: "1" },
      { id: "2", manager: "Ana", manager_employment_id: "1" },
      { id: "3", manager: "Pat", manager_email: "PAT@example.com" },
      { id: "4", manager: "Pat", manager_email: "pat@example.com" },
    ], TODAY);
    expect(people.map((p) => p.manager.kind)).toEqual(["none", "internal", "external", "external"]);
    expect(people[2].manager).toEqual(people[3].manager);
  });

  it("survives blank, wrongly typed and malformed records", () => {
    const { people, skipped } = projectEmployments([{ id: "1", full_name: " ", job_title: 7 }, { full_name: "No id" }, null], TODAY);
    expect(people).toMatchObject([{ name: "Name missing", title: null }]);
    expect(skipped).toBe(2);
  });
});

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

describe("start dates", () => {
  const project = (status: string, provisional_start_date: string) =>
    projectEmployments([{ id: "1", status, provisional_start_date }], TODAY).people[0];

  it("separates people who have not started from current staff", () => {
    expect(project("active", "2026-06-16").lifecycle).toBe("upcoming");
    expect(project("active", TODAY).lifecycle).toBe("active");
  });

  it("notices onboarding that has run past the start date", () => {
    expect(project("created", "2026-06-14")).toMatchObject({ lifecycle: "onboarding", startOverdue: true });
    expect(project("created", "2026-07-01").startOverdue).toBe(false);
  });
});

describe("fetchOrgData", () => {
  afterEach(() => vi.unstubAllGlobals());

  const stub = (bulk: (url: string, call: number) => Response) => {
    let calls = 0;
    const mock = vi.fn(async (url: string) =>
      url.includes("identity") ? Response.json({ data: { company: { name: "Acme" } } }) : bulk(url, ++calls),
    );
    vi.stubGlobal("fetch", mock);
    return () => calls;
  };

  it("follows the cursor to the last page", async () => {
    stub((url) => url.includes("cursor=a%2Fb") ? Response.json({ data: [{ id: "2" }], next_cursor: null }) : Response.json({ data: [{ id: "1" }], next_cursor: "a/b" }));
    expect((await fetchOrgData("t")).people.map((p) => p.id)).toEqual(["1", "2"]);
  });

  it("waits out a rate limit, then retries", async () => {
    const calls = stub((_, call) => call === 1
      ? new Response("{}", { status: 429, headers: { "x-ratelimit-reset": "5" } })
      : Response.json({ data: [], next_cursor: null }));
    await fetchOrgData("t");
    expect(calls()).toBe(2);
  });

  it("does not retry a rejected token", async () => {
    const calls = stub(() => new Response("{}", { status: 401 }));
    await expect(fetchOrgData("t")).rejects.toMatchObject({ status: 401 });
    expect(calls()).toBe(1);
  });

  it("refuses a cursor that repeats instead of showing a partial chart", async () => {
    stub(() => Response.json({ data: [], next_cursor: "same" }));
    await expect(fetchOrgData("t")).rejects.toThrow("pagination");
  });
});
