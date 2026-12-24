import { describe, expect, it } from "vitest";
import { projectEmployments } from "@/lib/remote/project";
import { TODAY } from "./people";

const project = (...raw: unknown[]) => projectEmployments(raw, TODAY);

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

describe("broken records", () => {
  it.each([
    ["null", null], ["text", "Ana"], ["a list", []], ["no id", { full_name: "Ana" }],
    ["an empty id", { id: "" }], ["a numeric id", { id: 7 }],
  ])("skips and counts a record that is %s, and keeps the rest", (_, record) => {
    const { people, skipped } = project(record, { id: "ok" });
    expect(people.map((p) => p.id)).toEqual(["ok"]);
    expect(skipped).toBe(1);
  });

  it("keeps a person whose optional fields all have the wrong type", () => {
    const fields = ["full_name", "job_title", "department", "country", "status", "employment_lifecycle_stage", "termination_date", "provisional_start_date", "manager", "manager_email", "manager_employment_id"];
    const { people, skipped } = project({ id: "1", ...Object.fromEntries(fields.map((f) => [f, 42])) });
    expect(skipped).toBe(0);
    expect(people[0]).toMatchObject({ name: "Name missing", title: null, department: null, country: null, manager: { kind: "none" } });
  });

  it("shows someone once when Remote returns them twice", () => {
    const { people } = project({ id: "1", full_name: "Old" }, { id: "1", full_name: "New" });
    expect(people.map((p) => p.name)).toEqual(["New"]);
  });

  it("handles a manager outside Remote with only an email or only a name", () => {
    const { people } = project({ id: "1", manager_email: "pat@example.com" }, { id: "2", manager: "Sam" });
    expect(people[0].manager).toMatchObject({ kind: "external", name: "Unnamed manager" });
    expect(people[1].manager).toMatchObject({ kind: "external", name: "Sam" });
    expect(JSON.stringify(people)).not.toContain("example.com");
  });
});

describe("start dates", () => {
  const starting = (status: string, provisional_start_date: string) =>
    projectEmployments([{ id: "1", status, provisional_start_date }], TODAY).people[0];

  it("separates people who have not started from current staff", () => {
    expect(starting("active", "2026-06-16").lifecycle).toBe("upcoming");
    expect(starting("active", TODAY).lifecycle).toBe("active");
  });

  it("notices onboarding that has run past the start date", () => {
    expect(starting("created", "2026-06-14")).toMatchObject({ lifecycle: "onboarding", startOverdue: true });
    expect(starting("created", "2026-07-01").startOverdue).toBe(false);
  });
});

describe("cleaning up fields", () => {
  it("trims spaces and reads the country name", () => {
    expect(project({ id: "1", full_name: " Ana ", job_title: " Engineer ", department: " Sales ", country: { name: "Portugal" } }).people[0])
      .toMatchObject({ name: "Ana", title: "Engineer", department: "Sales", country: "Portugal" });
  });

  it("uses the preferred name when the full name is missing", () => {
    expect(project({ id: "1", personal_details: { full_preferred_name: "Ana" } }).people[0]).toMatchObject({ name: "Ana", fullName: null });
  });

  it("links by employee ID even when a manager's name and email are present", () => {
    expect(project({ id: "1", manager: "Pat", manager_email: "pat@example.com", manager_employment_id: "9" }).people[0].manager).toEqual({ kind: "internal", id: "9" });
  });

  it("keeps outside managers with the same name but different emails apart", () => {
    const [a, b] = project({ id: "1", manager: "Pat", manager_email: "one@example.com" }, { id: "2", manager: "Pat", manager_email: "two@example.com" }).people;
    expect(a.manager).not.toEqual(b.manager);
  });

  it("calls a start overdue only after the planned day, and only while onboarding", () => {
    expect(project({ id: "1", status: "created", provisional_start_date: TODAY }).people[0].startOverdue).toBe(false);
    expect(project({ id: "1", status: "active", provisional_start_date: "2026-01-01" }).people[0].startOverdue).toBe(false);
  });
});
