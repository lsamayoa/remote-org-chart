import type { Placed } from "./layout";
import type { OrgModel } from "./types";

/** A card as drawn right now, which may be halfway through a move. */
export type Shown = Placed & { opacity: number };
type Step = { from: Shown; to: Shown };

/**
 * Pairs every card with where it starts and ends. New cards grow out of their nearest manager
 * on screen, and removed cards fold back into the nearest manager that stays.
 */
export function planTransition(model: OrgModel, shown: Shown[], target: Placed[]): Step[] {
  const before = new Map(shown.map((card) => [card.id, card]));
  const after = new Map(target.map((card) => [card.id, card]));

  const nearestManager = (id: string, cards: Map<string, Placed>) => {
    let up = model.nodes[id]?.parentId;
    while (up && !cards.has(up)) up = model.nodes[up]?.parentId;
    return up ? cards.get(up) : undefined;
  };

  const staying = target.map((card): Step => {
    const to = { ...card, opacity: 1 };
    const from = before.get(card.id) ?? { ...(nearestManager(card.id, before) ?? card), opacity: 0 };
    return { from: { ...to, x: from.x, y: from.y, opacity: from.opacity }, to };
  });
  const leaving = shown
    .filter((card) => !after.has(card.id) && model.nodes[card.id])
    .map((from): Step => {
      const { x, y } = nearestManager(from.id, after) ?? from;
      return { from, to: { ...from, x, y, opacity: 0 } };
    });
  // Leaving cards come first, so they are drawn beneath the ones that stay.
  return [...leaving, ...staying];
}

/** The cards at a point in the transition, from 0 to 1. */
export function frameAt(steps: Step[], progress: number): Shown[] {
  const eased = 1 - (1 - progress) ** 3;
  const mix = (a: number, b: number) => a + (b - a) * eased;
  return steps.map(({ from, to }) => ({
    ...to,
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    opacity: mix(from.opacity, to.opacity),
  }));
}
