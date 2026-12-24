import { describe, expect, it } from "vitest";
import { ATTENTION_ID, ROOT_ID, ancestorsOf, buildOrg } from "@/lib/org/build-org";
import { CARD, layoutTree, NO_DEPARTMENT, visibleTree } from "@/lib/org/layout";
import type { ManagerRef, Person } from "@/lib/org/types";
import snapshot from "@/data/snapshot.json";

const under = (id: string): ManagerRef => ({ kind: "internal", id });
const person = (id: string, manager: ManagerRef = { kind: "none" }, extra: Partial<Person> = {}): Person => ({
  id, name: id, fullName: null, title: "Engineer", department: "Engineering", country: null, lifecycle: "active", startOverdue: false, manager, ...extra,
});
const build = (...people: Person[]) => buildOrg({ company: "Acme", people });
const flagged = (model: ReturnType<typeof build>, kind: string) => model.issues.find((i) => i.kind === kind)?.personIds;

describe("buildOrg", () => {
  it("nests reports and counts everyone below a manager", () => {
    const org = build(person("ceo"), person("lead", under("ceo")), person("dev", under("lead")));
    expect(org.nodes.ceo.total).toBe(2);
    expect(ancestorsOf(org, "dev").map((n) => n.id)).toEqual([ROOT_ID, "ceo", "lead"]);
  });

  it("puts people without a manager under the company", () => {
    const org = build(person("a"));
    expect(org.nodes.a.parentId).toBe(ROOT_ID);
    expect(flagged(org, "no-manager")).toEqual(["a"]);
  });

  it("groups people who share a manager outside Remote", () => {
    const pat: ManagerRef = { kind: "external", key: "1", name: "Pat" };
    const org = build(person("a", pat), person("b", pat));
    expect(org.nodes["external:1"]).toMatchObject({ label: "Pat", childIds: ["a", "b"] });
    expect(org.headcount).toBe(2);
  });

  it("keeps a loop visible, and leaves people who report into it in place", () => {
    const org = build(person("a", under("b")), person("b", under("a")), person("c", under("a")));
    expect(flagged(org, "loop")).toEqual(["a", "b"]);
    expect(org.nodes.a.parentId).toBe(ATTENTION_ID);
    expect(org.nodes.c.parentId).toBe("a");
    expect(org.nodes[ROOT_ID].total).toBe(3);
  });

  it("treats someone managing themselves as a loop", () => {
    expect(flagged(build(person("a", under("a"))), "loop")).toEqual(["a"]);
  });

  it("flags unknown and archived managers, and hides archived people", () => {
    const org = build(person("a", under("ghost")), person("old", undefined, { lifecycle: "archived" }), person("b", under("old")));
    expect(flagged(org, "unknown-manager")).toEqual(["a"]);
    expect(flagged(org, "archived-manager")).toEqual(["b"]);
    expect(org.nodes.old).toBeUndefined();
  });

  it("flags people reporting to someone who has left, without moving them", () => {
    const org = build(person("gone", undefined, { lifecycle: "offboarded" }), person("a", under("gone")));
    expect(flagged(org, "departed-manager")).toEqual(["a"]);
    expect(org.nodes.a.parentId).toBe("gone");
  });

  it("does not ask for a new manager for someone who has also left", () => {
    const left = { lifecycle: "offboarded" } as const;
    const org = build(person("gone", undefined, left), person("a", under("gone"), left));
    expect(flagged(org, "departed-manager")).toBeUndefined();
  });

  it("warns before a manager leaves", () => {
    const org = build(person("boss", undefined, { lifecycle: "leaving" }), person("a", under("boss")));
    expect(flagged(org, "leaving-manager")).toEqual(["a"]);
  });

  it("counts people who are joining or have left separately", () => {
    const org = build(person("a"), person("b", undefined, { lifecycle: "upcoming" }), person("c", undefined, { lifecycle: "onboarding", startOverdue: true }), person("d", undefined, { lifecycle: "offboarded" }));
    expect(org).toMatchObject({ headcount: 4, joining: 2, left: 1 });
    expect(flagged(org, "start-overdue")).toEqual(["c"]);
  });

  it("handles an empty company", () => {
    expect(build()).toMatchObject({ headcount: 0, issues: [] });
  });
});

describe("chart layout", () => {
  const org = buildOrg(snapshot as Parameters<typeof buildOrg>[0]);
  const everything = layoutTree(visibleTree(org, new Set(Object.keys(org.nodes)), null));

  it("shows every current person exactly once when fully expanded", () => {
    const people = everything.filter((p) => org.nodes[p.id].kind === "person").map((p) => p.id);
    expect(people).toHaveLength(org.headcount);
    expect(new Set(people).size).toBe(org.headcount);
  });

  it("never overlaps two cards", () => {
    const overlaps = everything.flatMap((a, i) =>
      everything.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < CARD.width && Math.abs(a.y - b.y) < CARD.height),
    );
    expect(overlaps).toEqual([]);
  });

  describe("department filter", () => {
    const sales = { department: "Sales" };
    const shown = (model: ReturnType<typeof build>, department: string) =>
      Object.fromEntries(layoutTree(visibleTree(model, new Set(), department)).map((c) => [c.id, c.parentId]));

    it("shows only that department, and keeps reporting lines inside it", () => {
      const small = build(person("ceo"), person("lead", under("ceo"), sales), person("rep", under("lead"), sales), person("dev", under("lead")));
      expect(shown(small, "Sales")).toEqual({ [ROOT_ID]: null, lead: ROOT_ID, rep: "lead" });
    });

    it("does not draw a false line past a manager from another department", () => {
      const mixed = build(person("lead", undefined, sales), person("dev", under("lead")), person("rep", under("dev"), sales));
      expect(shown(mixed, "Sales")).toEqual({ [ROOT_ID]: null, lead: ROOT_ID, rep: ROOT_ID });
    });

    it("can show people without a department", () => {
      expect(shown(build(person("a"), person("b", under("a"), { department: null })), NO_DEPARTMENT)).toEqual({ [ROOT_ID]: null, b: ROOT_ID });
    });

    it("shows each member once and nobody else, for every real department", () => {
      for (const department of org.departments) {
        const ids = Object.keys(shown(org, department)).filter((id) => id !== ROOT_ID);
        const members = Object.values(org.nodes).filter((n) => n.person?.department === department).map((n) => n.id);
        expect(ids.sort(), department).toEqual(members.sort());
      }
    });
  });
});
