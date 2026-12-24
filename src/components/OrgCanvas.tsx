"use client";

import {
  Background, BaseEdge, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow,
  type Edge, type EdgeProps, type Node, type NodeProps,
} from "@xyflow/react";
import { createContext, memo, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n";
import { ROOT_ID } from "@/lib/org/build-org";
import { CARD, type Placed } from "@/lib/org/layout";
import { frameAt, planTransition, type Shown } from "@/lib/org/transition";
import type { OrgModel, OrgNode } from "@/lib/org/types";

/** What the view should do after the next layout change. */
export type ViewIntent =
  | { type: "center"; id: string }
  /** Keep this card where it is on screen while the tree around it moves. */
  | { type: "hold"; id: string }
  | { type: "fit" };

type Props = {
  model: OrgModel;
  placed: Placed[];
  expanded: ReadonlySet<string>;
  selectedId: string | null;
  /** Name of the department being shown on its own, if any. */
  filter: string | null;
  intent: ViewIntent | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
};

type CardNode = Node<{ node: OrgNode; reportsTo: string }, "card">;

const TRANSITION_MS = 320;

/** React Flow has its own English text. Its hints about selecting and deleting cards do not apply here. */
const CONTROL_LABELS = {
  "node.a11yDescription.default": "",
  "node.a11yDescription.keyboardDisabled": "",
  "edge.a11yDescription.default": "",
  "controls.ariaLabel": t.chart.controls,
  "controls.zoomIn.ariaLabel": t.chart.zoomIn,
  "controls.zoomOut.ariaLabel": t.chart.zoomOut,
  "controls.fitView.ariaLabel": t.chart.fit,
};

const CardContext = createContext<Pick<Props, "expanded" | "selectedId" | "filter" | "onSelect" | "onToggle">>(null!);

/** Moving a card does not change its content, so it only redraws when its data does. */
const Card = memo(function Card({ data }: NodeProps<CardNode>) {
  const { expanded, selectedId, filter, onSelect, onToggle } = useContext(CardContext);
  const { node, reportsTo } = data;
  const person = node.person;
  const badge = person && person.lifecycle !== "active" && t.status[person.lifecycle];
  const open = expanded.has(node.id);

  const body = (
    <>
      <span className="flex items-start gap-2">
        <span className="line-clamp-1 flex-1 text-sm font-semibold">{node.label}</span>
        {badge && <span className="shrink-0 rounded bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold text-warn">{badge}</span>}
      </span>
      {person ? (
        <>
          <span className="line-clamp-1 text-xs">{person.title ?? t.missing.title}</span>
          <span className="mt-1 line-clamp-1 text-[11px] text-muted">{person.department ?? t.missing.department}</span>
          <span className="line-clamp-1 text-[11px] text-muted">{reportsTo}</span>
        </>
      ) : (
        <span className="text-xs opacity-80">
          {node.kind === "company" ? t.people(node.total) : node.kind === "external" ? t.chart.externalManager : t.chart.attentionHelp}
        </span>
      )}
    </>
  );

  const look =
    node.kind === "company" ? "border-ink bg-ink text-white"
    : node.kind === "attention" ? "border-warn bg-warn-soft"
    : node.kind === "external" ? "border-dashed border-muted bg-canvas"
    : "border-line bg-white";
  const box = `flex h-full w-full flex-col ${person ? "" : "justify-center"} rounded-lg border px-3 py-2.5 text-start ${look}`;

  return (
    <div className="pointer-events-auto relative" style={CARD}>
      <Handle id="top" type="target" position={Position.Top} className="invisible" />
      <Handle id="left" type="target" position={Position.Left} className="invisible" />
      {person ? (
        <button
          onClick={() => onSelect(node.id)}
          data-person={node.id}
          aria-pressed={selectedId === node.id}
          className={`${box} hover:border-accent ${selectedId === node.id ? "border-accent ring-2 ring-accent" : ""}`}
        >
          {body}
        </button>
      ) : (
        <div className={box}>{body}</div>
      )}
      {node.childIds.length > 0 && !filter && (
        <button
          onClick={() => onToggle(node.id)}
          aria-expanded={open}
          aria-label={(open ? t.chart.collapse : t.chart.expand)(node.label, node.total)}
          className="absolute -bottom-3 left-1/2 flex h-6 min-w-11 -translate-x-1/2 items-center justify-center gap-1 rounded-full border border-accent bg-white px-2 text-xs font-semibold text-accent hover:bg-accent-soft"
        >
          {t.format.number(node.total)}
          <svg viewBox="0 0 10 6" className={`w-2 transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden>
            <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </button>
      )}
      <Handle type="source" position={Position.Bottom} className="invisible" />
    </div>
  );
}, (before, after) => before.data === after.data);

/** Right-angled connector. Stacked cards are reached through the gap on their left. */
function Connector({ sourceX, sourceY, targetX, targetY, targetPosition, style }: EdgeProps) {
  const bus = sourceY + 40;
  const path =
    targetPosition === Position.Left
      ? `M${sourceX} ${sourceY}V${bus}H${targetX - 16}V${targetY}H${targetX}`
      : `M${sourceX} ${sourceY}V${bus}H${targetX}V${targetY}`;
  return <BaseEdge path={path} style={{ ...style, stroke: "var(--color-connector)", strokeWidth: 1.5 }} />;
}

const nodeTypes = { card: Card };
const edgeTypes = { connector: Connector };

function Canvas({ model, placed, intent, expanded, selectedId, filter, onSelect, onToggle }: Props) {
  const flow = useReactFlow();
  const container = useRef<HTMLDivElement>(null);
  const [cards, setCards] = useState<Shown[]>(() => placed.map((p) => ({ ...p, opacity: 1 })));
  /** The latest drawn frame, so a click during a transition continues from what is on screen. */
  const drawn = useRef(cards);
  /** Moves the whole layout so that a held card keeps its position. */
  const offset = useRef({ x: 0, y: 0 });

  const context = useMemo(
    () => ({ expanded, selectedId, filter, onSelect, onToggle }),
    [expanded, selectedId, filter, onSelect, onToggle],
  );

  useLayoutEffect(() => {
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : TRANSITION_MS;

    if (intent?.type === "hold") {
      const now = drawn.current.find((c) => c.id === intent.id);
      const next = placed.find((c) => c.id === intent.id);
      if (now && next) offset.current = { x: now.x - next.x, y: now.y - next.y };
    }
    const target = placed.map((p) => ({ ...p, x: p.x + offset.current.x, y: p.y + offset.current.y }));

    if (intent?.type === "center") {
      const card = target.find((c) => c.id === intent.id);
      if (card) {
        const zoom = Math.max(flow.getZoom(), 0.85);
        // On small screens the details panel covers the lower 60%, so aim for the middle of what is left.
        const covered = matchMedia("(max-width: 767px)").matches ? ((container.current?.clientHeight ?? 0) * 0.3) / zoom : 0;
        void flow.setCenter(card.x + CARD.width / 2, card.y + CARD.height / 2 + covered, { zoom, duration });
      }
    } else if (intent?.type === "fit" && container.current) {
      // Uses the final positions, because the cards are still moving. Never zooms in past 100%.
      const { clientWidth, clientHeight } = container.current;
      const left = Math.min(...target.map((c) => c.x)) - 48;
      const top = Math.min(...target.map((c) => c.y)) - 48;
      const width = Math.max(...target.map((c) => c.x)) + CARD.width + 48 - left;
      const height = Math.max(...target.map((c) => c.y)) + CARD.height + 48 - top;
      const zoom = Math.max(0.1, Math.min(1, clientWidth / width, clientHeight / height));
      void flow.setCenter(left + width / 2, top + height / 2, { zoom, duration });
    }

    const show = (next: Shown[]) => {
      drawn.current = next;
      setCards(next);
    };
    const steps = planTransition(model, drawn.current, target);
    const still = steps.every(({ from, to }) => from.x === to.x && from.y === to.y && from.opacity === to.opacity);
    if (still || duration === 0) {
      show(target.map((c) => ({ ...c, opacity: 1 })));
      return;
    }

    const started = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const progress = Math.min(1, Math.max(0, (time - started) / duration));
      // The last frame drops the cards that have finished leaving.
      show(progress === 1 ? target.map((c) => ({ ...c, opacity: 1 })) : frameAt(steps, progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [model, placed, intent, flow]);

  /** Kept separate from positions, so card content stays the same object while it moves. */
  const content = useMemo(() => {
    const reportsTo = (node: OrgNode) => {
      const parent = node.parentId ? model.nodes[node.parentId] : null;
      if (parent?.kind === "attention") return t.chart.unresolvedManager;
      return parent?.kind === "person" || parent?.kind === "external" ? t.chart.reportsTo(parent.label) : t.chart.noManager;
    };
    const content = new Map(Object.values(model.nodes).map((node) => [node.id, { node, reportsTo: reportsTo(node) }]));
    // With a filter, the top card stands for the department instead of the company.
    const root = model.nodes[ROOT_ID];
    if (filter) content.set(ROOT_ID, { node: { ...root, label: filter, total: placed.length - 1 }, reportsTo: "" });
    return content;
  }, [model, placed, filter]);

  const nodes = cards.flatMap<CardNode>(({ id, x, y, opacity }) => {
    const data = content.get(id);
    // Without `measured`, React Flow forgets where lines attach on every frame and hides them.
    return data ? [{ id, type: "card", position: { x, y }, ...CARD, measured: CARD, data, style: { opacity } }] : [];
  });
  const edges = cards.flatMap<Edge>(({ id, parentId, stacked, opacity }) =>
    parentId ? [{ id, type: "connector", source: parentId, target: id, targetHandle: stacked ? "left" : "top", style: { opacity } }] : [],
  );

  /** Opens with the company at the top and readable cards, instead of shrinking the whole tree to fit. */
  const openAtTop = () => {
    const root = placed.find((p) => p.id === ROOT_ID)!;
    const zoom = 0.85;
    const width = container.current?.clientWidth ?? 0;
    void flow.setViewport({ x: width / 2 - (root.x + CARD.width / 2) * zoom, y: 32 - root.y * zoom, zoom });
  };

  return (
    <CardContext value={context}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        ref={container}
        onInit={openAtTop}
        style={{ background: "var(--color-canvas)" }}
        minZoom={0.1}
        maxZoom={1.5}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        onlyRenderVisibleElements
        aria-label={t.chart.label}
        ariaLabelConfig={CONTROL_LABELS}
      >
        <Background color="#c3cdd3" gap={24} />
        <Controls showInteractive={false} className="m-4! overflow-hidden rounded-md border border-line bg-white" />
      </ReactFlow>
    </CardContext>
  );
}

export function OrgCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
