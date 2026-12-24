import { describe, expect, it } from "vitest";
import type { OrgModel } from "@/lib/org/types";
import { layoutTree, visibleTree } from "@/lib/org/layout";
import { frameAt, planTransition, type Shown } from "@/lib/org/transition";
import { build, person, under } from "./people";

const model = build(person("boss"), person("a", under("boss")), person("b", under("boss")), person("a1", under("a")));
const show = (org: OrgModel, open: string[]) => layoutTree(visibleTree(org, new Set(open), null)).map((card) => ({ ...card, opacity: 1 }));
const layout = (...open: string[]) => show(model, open);
const closed = layout("company");
const open = layout("company", "boss");
const find = (cards: Shown[], id: string) => cards.find((card) => card.id === id)!;

describe("planTransition", () => {
  it("grows new cards out of their manager and ends on the exact layout", () => {
    const steps = planTransition(model, closed, open);
    const { x, y } = find(closed, "boss");
    expect(find(frameAt(steps, 0), "a")).toMatchObject({ x, y, opacity: 0 });
    expect(frameAt(steps, 1)).toEqual(open);
  });

  it("folds removed cards into the manager that stays", () => {
    const { x, y } = find(closed, "boss");
    expect(find(frameAt(planTransition(model, open, closed), 1), "a")).toMatchObject({ x, y, opacity: 0 });
  });

  it("continues from the current frame when interrupted", () => {
    const halfway = frameAt(planTransition(model, closed, open), 0.5);
    expect(find(frameAt(planTransition(model, halfway, closed), 0), "a")).toMatchObject(find(halfway, "a"));
  });

  it("folds a whole branch into the nearest manager that stays", () => {
    const end = frameAt(planTransition(model, layout("company", "boss", "a"), closed), 1);
    const { x, y } = find(closed, "boss");
    expect(find(end, "a1")).toMatchObject({ x, y, opacity: 0 });
  });

  it("fades a card in where it belongs when no manager is on screen", () => {
    const { x, y } = find(open, "a");
    expect(find(frameAt(planTransition(model, [], open), 0), "a")).toMatchObject({ x, y, opacity: 0 });
  });

  it("draws leaving cards beneath the ones that stay", () => {
    const ids = frameAt(planTransition(model, open, closed), 0).map((card) => card.id);
    expect(ids.indexOf("a")).toBeLessThan(ids.indexOf("boss"));
  });

  it("drops people who disappear in a refresh while the chart is moving", () => {
    const after = build(person("a"));
    const steps = planTransition(after, open, show(after, ["company"]));
    expect(frameAt(steps, 0).map((card) => card.id)).not.toContain("boss");
    expect(frameAt(steps, 1)).toEqual(show(after, ["company"]));
  });
});

describe("frameAt", () => {
  it("moves quickly at first, then settles", () => {
    const at = (x: number) => ({ ...find(closed, "boss"), x, y: 0 });
    const x = (progress: number) => frameAt([{ from: at(0), to: at(100) }], progress)[0].x;
    expect([x(0), x(0.5), x(1)]).toEqual([0, 87.5, 100]);
  });
});
