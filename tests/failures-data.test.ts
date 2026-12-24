import { describe, expect, it } from "vitest";
import snapshot from "@/data/snapshot.json";
import { ATTENTION_ID, buildOrg, ROOT_ID } from "@/lib/org/build-org";
import { layoutTree, visibleTree } from "@/lib/org/layout";
import { frameAt, planTransition } from "@/lib/org/transition";
import type { IssueKind, Lifecycle, ManagerRef, Person } from "@/lib/org/types";
import { lifecycleOf, projectEmployments } from "@/lib/remote/project";

const TODAY = "2026-06-15";
const under = (id: string): ManagerRef => ({ kind: "internal", id });
const person = (id: string, manager: ManagerRef = { kind: "none" }, extra: Partial<Person> = {}): Person => ({
  id, name: id, fullName: null, title: "Engineer", department: "Engineering", country: null, lifecycle: "active", startOverdue: false, manager, ...extra,
});
const build = (...people: Person[]) => buildOrg({ company: "Acme", people });
const flagged = (model: ReturnType<typeof build>, kind: IssueKind) => model.issues.find((i) => i.kind === kind)?.personIds;
const project = (...raw: unknown[]) => projectEmployments(raw, TODAY);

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
  ])("%s", (_, fields, expected) => expect(status(fields)).toBe(expected));
});

describe("broken reporting lines", () => {
  it("finds separate loops of any length, and only their members", () => {
    // "e" and "d" come first, so the search enters the loop from outside it.
    const org = build(
      person("e", under("d")), person("d", under("a")),
      person("a", under("b")), person("b", under("c")), person("c", under("a")),
      person("x", under("y")), person("y", under("x")),
    );
    expect(flagged(org, "loop")?.sort()).toEqual(["a", "b", "c", "x", "y"]);
    expect(org.nodes.e.parentId).toBe("d");
    expect(org.nodes[ATTENTION_ID].total).toBe(7);
  });

  it("does not call it a loop when the other person is archived", () => {
    const org = build(person("a", under("old")), person("old", under("a"), { lifecycle: "archived" }));
    expect(flagged(org, "loop")).toBeUndefined();
    expect(flagged(org, "archived-manager")).toEqual(["a"]);
  });

  it("keeps a whole team together when its manager is missing", () => {
    const org = build(person("lead", under("ghost")), person("dev", under("lead")));
    expect(org.nodes.lead.parentId).toBe(ATTENTION_ID);
    expect(org.nodes.dev.parentId).toBe("lead");
  });

  it("flags every kind of missing or outdated detail", () => {
    const org = build(person("a", undefined, { title: null, department: null }), person("b", undefined, { lifecycle: "offboarded" }));
    expect(flagged(org, "no-title")).toEqual(["a"]);
    expect(flagged(org, "no-department")).toEqual(["a"]);
    expect(flagged(org, "still-active")).toEqual(["b"]);
  });

  it("shows an empty chart when everyone is archived", () => {
    const org = build(person("a", undefined, { lifecycle: "archived" }));
    expect(org).toMatchObject({ headcount: 0, issues: [], departments: [] });
    expect(layoutTree(visibleTree(org, new Set(), null)).map((c) => c.id)).toEqual([ROOT_ID]);
  });

  it("handles a reporting line 1,000 people deep", () => {
    const org = build(...Array.from({ length: 1000 }, (_, i) => person(`p${i}`, i ? under(`p${i - 1}`) : undefined)));
    expect(layoutTree(visibleTree(org, new Set(Object.keys(org.nodes)), null))).toHaveLength(1001);
  });

  it("never loses or repeats anyone, however tangled the managers are", () => {
    // A small seeded generator, so a failure can be repeated.
    let seed = 1;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const states: Lifecycle[] = ["active", "upcoming", "onboarding", "leaving", "offboarded", "archived"];

    for (let company = 0; company < 300; company++) {
      const size = 1 + random(12);
      const people = Array.from({ length: size }, (_, i) => {
        // Points at anyone, including themselves and people who do not exist.
        const manager: ManagerRef = [under(`p${random(size + 2)}`), under(`p${random(size)}`), { kind: "none" } as const, { kind: "external", key: "1", name: "Pat" } as const][random(4)];
        return person(`p${i}`, manager, { lifecycle: states[random(states.length)] });
      });
      const org = build(...people);
      const drawn = layoutTree(visibleTree(org, new Set(Object.keys(org.nodes)), null)).filter((c) => org.nodes[c.id].person).map((c) => c.id);
      const expected = people.filter((p) => p.lifecycle !== "archived").map((p) => p.id);
      expect(drawn.sort(), `company ${company}`).toEqual(expected.sort());
      expect(org.nodes[ROOT_ID].total).toBe(expected.length);
    }
  });
});

describe("view edge cases", () => {
  it("shows only the company when nobody is in the chosen department", () => {
    expect(layoutTree(visibleTree(build(person("a")), new Set(), "Gone")).map((c) => c.id)).toEqual([ROOT_ID]);
  });

  it("drops people who disappear in a refresh while the chart is moving", () => {
    const shown = (model: ReturnType<typeof build>) =>
      layoutTree(visibleTree(model, new Set(Object.keys(model.nodes)), null)).map((c) => ({ ...c, opacity: 1 }));
    const before = build(person("boss"), person("a", under("boss")));
    const after = build(person("a"));
    const steps = planTransition(after, shown(before), shown(after));
    expect(frameAt(steps, 0).map((c) => c.id)).not.toContain("boss");
    expect(frameAt(steps, 1)).toEqual(shown(after));
  });
});

it("ships a saved copy with chart fields and visible people only", () => {
  const allowed = ["country", "department", "fullName", "id", "lifecycle", "manager", "name", "startOverdue", "title"];
  for (const p of snapshot.people) expect(Object.keys(p).sort()).toEqual(allowed);
  expect(JSON.stringify(snapshot)).not.toContain("@");
  expect(snapshot.people.filter((p) => p.lifecycle === "archived")).toEqual([]);
});
