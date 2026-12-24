import { describe, expect, it } from "vitest";
import { ATTENTION_ID, ROOT_ID, ancestorsOf, buildOrg, isInLoop, withoutPeopleWhoLeft } from "@/lib/org/build-org";
import { layoutTree, visibleTree } from "@/lib/org/layout";
import type { Lifecycle, ManagerRef } from "@/lib/org/types";
import { build, flagged, outside, person, text, under } from "./people";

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
    const pat = outside("Pat");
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
    const org = build(person("a"), person("b", undefined, { lifecycle: "upcoming" }), person("c", undefined, { lifecycle: "onboarding", startOverdue: true }), person("d", undefined, { lifecycle: "offboarded" }), person("e", undefined, { lifecycle: "unknown" }));
    expect(org).toMatchObject({ headcount: 5, joining: 2, left: 1, unknown: 1 });
    expect(flagged(org, "unknown-status")).toEqual(["e"]);
    expect(flagged(org, "start-overdue")).toEqual(["c"]);
  });

  it("handles an empty company", () => {
    expect(build()).toMatchObject({ headcount: 0, issues: [] });
  });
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
    expect(flagged(org, "status-not-updated")).toEqual(["b"]);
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
    const states: Lifecycle[] = ["active", "upcoming", "onboarding", "leaving", "offboarded", "archived", "unknown"];

    for (let company = 0; company < 300; company++) {
      const size = 1 + random(12);
      const people = Array.from({ length: size }, (_, i) => {
        // Points at anyone, including themselves and people who do not exist.
        const manager: ManagerRef = [under(`p${random(size + 2)}`), under(`p${random(size)}`), { kind: "none" } as const, outside("Pat")][random(4)];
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

describe("order and totals", () => {
  it("lists the largest teams first, then sorts by name", () => {
    const org = build(person("zoe"), person("ben"), person("lead"), person("x", under("lead")), person("ana"));
    expect(org.nodes[ROOT_ID].childIds).toEqual(["lead", "ana", "ben", "zoe"]);
  });

  it("gives the same order for people with the same name, whatever order they arrive in", () => {
    const [a, b] = [person("a", undefined, { name: "Ana" }), person("b", undefined, { name: "Ana" })];
    expect(build(b, a).nodes[ROOT_ID].childIds).toEqual(["a", "b"]);
    expect(build(a, b).nodes[ROOT_ID].childIds).toEqual(["a", "b"]);
  });

  it("counts people, but not the cards that group them", () => {
    const org = build(person("a", outside("Pat")), person("b", under("ghost")));
    expect(org.nodes["external:1"].total).toBe(1);
    expect(org.nodes[ATTENTION_ID].total).toBe(1);
    expect(org.nodes[ROOT_ID].total).toBe(2);
  });

  it("sorts names the way each language does", () => {
    const people = [person("a", undefined, { name: "Zorn" }), person("b", undefined, { name: "Ärlig" })];
    const order = (locale: string) => buildOrg({ company: "Acme", people }, { ...text, locale }).nodes[ROOT_ID].childIds;
    expect(order("en")).toEqual(["b", "a"]);
    expect(order("sv")).toEqual(["a", "b"]);
  });

  it("labels people and outside managers without a name", () => {
    const org = build(person("a", { kind: "external", key: "1", name: null }, { name: null }));
    expect([org.nodes.a.label, org.nodes["external:1"].label]).toEqual(["Name missing", "Unnamed manager"]);
  });

  it("lists each department once, in order, without those of archived people", () => {
    const from = (id: string, department: string | null, lifecycle: Lifecycle = "active") => person(id, undefined, { department, lifecycle });
    expect(build(from("a", "Sales"), from("b", "Legal"), from("c", "Sales"), from("d", null), from("e", "Old", "archived")).departments).toEqual(["Legal", "Sales"]);
  });

  it("puts the most urgent problems first", () => {
    const org = build(person("gone", undefined, { lifecycle: "offboarded", title: null }), person("a", under("gone")), person("b", under("ghost")), person("c", under("c")));
    expect(org.issues.map((issue) => issue.kind)).toEqual(["departed-manager", "loop", "unknown-manager", "status-not-updated", "no-manager", "no-title"]);
  });

  it("keeps separate managers outside Remote apart, even with the same name", () => {
    const org = build(person("a", outside("Pat", "1")), person("b", outside("Pat", "2")));
    expect(org.nodes[ROOT_ID].childIds).toEqual(["external:1", "external:2"]);
  });

  it("adds no Needs attention card and no issues when nothing is wrong", () => {
    const org = build(person("a", outside("Pat")));
    expect(org.nodes[ATTENTION_ID]).toBeUndefined();
    expect(org.issues).toEqual([]);
  });

  it("reports a loop once, without also warning that a manager in it is leaving", () => {
    const org = build(person("a", under("b")), person("b", under("a"), { lifecycle: "leaving" }));
    expect(org.issues).toEqual([{ kind: "loop", personIds: ["a", "b"] }]);
  });

  it("does not ask someone who has left to replace a manager who is leaving", () => {
    const org = build(person("boss", undefined, { lifecycle: "leaving" }), person("a", under("boss"), { lifecycle: "offboarded" }));
    expect(flagged(org, "leaving-manager")).toBeUndefined();
  });
});

describe("isInLoop", () => {
  const loops = (...people: ReturnType<typeof person>[]) => people.map((p) => p.id).filter((id) => isInLoop(id, new Map(people.map((p) => [p.id, p])))).sort();

  it("finds nobody in a healthy team", () => expect(loops(person("a"), person("b", under("a")), person("c", under("b")))).toEqual([]));
  it("finds nobody when the line ends at an unknown person", () => expect(loops(person("a", under("ghost")))).toEqual([]));
  it("leaves out people who only report into a loop", () =>
    expect(loops(person("c", under("b")), person("b", under("a")), person("a", under("b")))).toEqual(["a", "b"]));
});

describe("ancestorsOf", () => {
  it("returns nobody above the company, or above someone who is not on the chart", () => {
    const org = build(person("a"));
    expect(ancestorsOf(org, ROOT_ID)).toEqual([]);
    expect(ancestorsOf(org, "ghost")).toEqual([]);
  });

  it("includes the card for a manager outside Remote", () => {
    expect(ancestorsOf(build(person("a", outside("Pat"))), "a").map((node) => node.label)).toEqual(["Acme", "Pat"]);
  });
});

describe("withoutPeopleWhoLeft", () => {
  const gone = { lifecycle: "offboarded" } as const;
  const hide = (...people: ReturnType<typeof person>[]) => withoutPeopleWhoLeft(build(...people), "en-GB");

  it("moves the reports of someone who left under the company, with their own team", () => {
    const { nodes } = hide(person("ceo"), person("ex", under("ceo"), gone), person("lead", under("ex")), person("dev", under("lead")));
    expect(Object.keys(nodes).sort()).toEqual(["ceo", ROOT_ID, "dev", "lead"]);
    expect([nodes.lead.parentId, nodes.dev.parentId]).toEqual([ROOT_ID, "lead"]);
    expect(nodes[ROOT_ID].childIds).toEqual(["lead", "ceo"]);
  });

  it("counts teams without the people who left", () => {
    const { nodes } = hide(person("ceo"), person("ex", under("ceo"), gone), person("dev", under("ceo")));
    expect([nodes[ROOT_ID].total, nodes.ceo.total]).toEqual([2, 1]);
  });

  it("drops a group card once everyone in it has left, and keeps one that still has people", () => {
    expect(hide(person("a", under("ghost"), gone)).nodes[ATTENTION_ID]).toBeUndefined();
    expect(hide(person("a", under("ghost"), gone), person("b", under("ghost"))).nodes[ATTENTION_ID].childIds).toEqual(["b"]);
  });

  it("keeps people who are leaving or joining, and does not change the full chart", () => {
    const full = build(person("a", undefined, { lifecycle: "leaving" }), person("b", undefined, { lifecycle: "upcoming" }), person("ex", undefined, gone));
    const before = structuredClone(full);
    expect(withoutPeopleWhoLeft(full, "en-GB").nodes[ROOT_ID].childIds).toEqual(["a", "b"]);
    expect(full).toEqual(before);
  });
});
