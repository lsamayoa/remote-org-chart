import { describe, expect, it } from "vitest";
import snapshot from "@/data/snapshot.json";
import { buildOrg, ROOT_ID } from "@/lib/org/build-org";
import { CARD, layoutTree, NO_DEPARTMENT, visibleTree, type VisibleNode } from "@/lib/org/layout";
import { build, person, text, under } from "./people";

describe("the whole sandbox company", () => {
  const org = buildOrg(snapshot as Parameters<typeof buildOrg>[0], text);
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

describe("visibleTree", () => {
  const org = build(person("boss"), person("lead", under("boss")), person("dev", under("lead")));
  const ids = (...open: string[]) => layoutTree(visibleTree(org, new Set(open), null)).map((card) => card.id);

  it("shows only the company until it is opened", () => expect(ids()).toEqual([ROOT_ID]));
  it("opens one level at a time", () => expect(ids(ROOT_ID, "boss")).toEqual([ROOT_ID, "boss", "lead"]));
  it("hides an open team inside a closed one", () => expect(ids(ROOT_ID, "lead")).toEqual([ROOT_ID, "boss"]));

  it("shows only the company when nobody is in the chosen department", () => {
    expect(layoutTree(visibleTree(org, new Set(), "Gone")).map((card) => card.id)).toEqual([ROOT_ID]);
  });
});

describe("layoutTree", () => {
  const node = (id: string, ...children: VisibleNode[]): VisibleNode => ({ id, children });
  const team = (size: number) => Array.from({ length: size }, (_, i) => node(`p${i}`));
  const cards = (root: VisibleNode) => Object.fromEntries(layoutTree(root).map((card) => [card.id, card]));

  it("puts a lone report directly below its manager, without a side connector", () => {
    const { boss, a } = cards(node("boss", node("a")));
    expect(a).toMatchObject({ x: boss.x, parentId: "boss", stacked: false });
    expect(a.y).toBeGreaterThan(boss.y + CARD.height);
  });

  it("stacks people who have no open team", () => {
    const { p0, p1 } = cards(node("boss", ...team(2)));
    expect(p1.x).toBe(p0.x);
    expect(p1.y).toBeGreaterThan(p0.y + CARD.height);
    expect([p0.stacked, p1.stacked]).toEqual([true, true]);
  });

  it("puts a team of 27 in 4 columns and 7 rows, not one long row", () => {
    const people = layoutTree(node("boss", ...team(27))).filter((card) => card.id !== "boss");
    expect(new Set(people.map((card) => card.x)).size).toBe(4);
    expect(new Set(people.map((card) => card.y)).size).toBe(7);
  });

  it("centres a manager above their team", () => {
    const { boss, a, b } = cards(node("boss", node("a", node("a1")), node("b", node("b1"))));
    expect(boss.x).toBe((a.x + b.x) / 2);
    expect(a.y).toBe(b.y);
  });

  it("puts open teams first, and stacks everyone else beside them", () => {
    const { p0, p1, lead } = cards(node("boss", ...team(2), node("lead", node("dev"))));
    expect(p0.x).toBeGreaterThanOrEqual(lead.x + CARD.width);
    expect(p1.x).toBe(p0.x);
  });
});
