import { describe, expect, it } from "vitest";
import { buildOrg } from "@/lib/org/build-org";
import { layoutTree, visibleTree } from "@/lib/org/layout";
import { frameAt, planTransition } from "@/lib/org/transition";
import type { ManagerRef, Person } from "@/lib/org/types";

const person = (id: string, manager?: string): Person => ({
  id, name: id, fullName: null, title: null, department: null, country: null, lifecycle: "active", startOverdue: false,
  manager: (manager ? { kind: "internal", id: manager } : { kind: "none" }) as ManagerRef,
});
const model = buildOrg({ company: "Acme", people: [person("boss"), person("a", "boss"), person("b", "boss")] });
const layout = (...open: string[]) => layoutTree(visibleTree(model, new Set(open), null)).map((c) => ({ ...c, opacity: 1 }));
const closed = layout("company");
const open = layout("company", "boss");
const find = (cards: typeof closed, id: string) => cards.find((c) => c.id === id)!;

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
});
