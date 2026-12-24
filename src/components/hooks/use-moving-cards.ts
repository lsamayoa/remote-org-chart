import { getViewportForBounds, useReactFlow } from "@xyflow/react";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { CARD, type Placed } from "@/lib/org/layout";
import { frameAt, planTransition, type Shown } from "@/lib/org/transition";
import type { OrgModel } from "@/lib/org/types";

/** What the view should do after the next layout change. */
export type ViewIntent =
  | { type: "center"; id: string }
  /** Keep this card where it is on screen while the tree around it moves. */
  | { type: "hold"; id: string }
  | { type: "fit" };

const TRANSITION_MS = 320;
const MARGIN = 48;

const still = (cards: Placed[]): Shown[] => cards.map((card) => ({ ...card, opacity: 1 }));

/** Moves the cards, and the view if asked, whenever the layout changes. Returns the cards to draw right now. */
export function useMovingCards(model: OrgModel, placed: Placed[], intent: ViewIntent | null, container: RefObject<HTMLElement | null>) {
  const flow = useReactFlow();
  const [cards, setCards] = useState(() => still(placed));
  /** The latest drawn frame, so a click during a transition continues from what is on screen. */
  const drawn = useRef(cards);
  /** Moves the whole layout so that a held card keeps its position. */
  const offset = useRef({ x: 0, y: 0 });

  useLayoutEffect(() => {
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : TRANSITION_MS;
    const { clientWidth = 0, clientHeight = 0 } = container.current ?? {};
    const show = (next: Shown[]) => {
      drawn.current = next;
      setCards(next);
    };

    if (intent?.type === "hold") {
      const now = drawn.current.find((card) => card.id === intent.id);
      const next = placed.find((card) => card.id === intent.id);
      if (now && next) offset.current = { x: now.x - next.x, y: now.y - next.y };
    }
    const target = placed.map((card) => ({ ...card, x: card.x + offset.current.x, y: card.y + offset.current.y }));

    // The view aims at the final positions, because the cards are still moving.
    const centered = intent?.type === "center" && target.find((card) => card.id === intent.id);
    if (centered) {
      const zoom = Math.max(flow.getZoom(), 0.85);
      // On small screens the details panel covers the lower 60%, so aim for the middle of what is left.
      const covered = matchMedia("(max-width: 767px)").matches ? (clientHeight * 0.3) / zoom : 0;
      void flow.setCenter(centered.x + CARD.width / 2, centered.y + CARD.height / 2 + covered, { zoom, duration });
    }
    if (intent?.type === "fit") {
      // Never zooms in past 100%.
      void flow.setViewport(getViewportForBounds(boundsOf(target), clientWidth, clientHeight, 0.1, 1, 0), { duration });
    }

    const steps = planTransition(model, drawn.current, target);
    const moves = steps.some(({ from, to }) => from.x !== to.x || from.y !== to.y || from.opacity !== to.opacity);
    if (!moves || duration === 0) return show(still(target));

    const started = performance.now();
    let frame = requestAnimationFrame(function draw(time) {
      const progress = Math.min(1, Math.max(0, (time - started) / duration));
      // The last frame drops the cards that have finished leaving.
      if (progress === 1) return show(still(target));
      show(frameAt(steps, progress));
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [model, placed, intent, flow, container]);

  return cards;
}

/** The area the cards cover, with a margin around it. */
function boundsOf(cards: Placed[]) {
  const xs = cards.map((card) => card.x);
  const ys = cards.map((card) => card.y);
  const [x, y] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN];
  return { x, y, width: Math.max(...xs) + CARD.width + MARGIN - x, height: Math.max(...ys) + CARD.height + MARGIN - y };
}
