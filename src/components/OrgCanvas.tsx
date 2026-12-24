"use client";

import {
  Background, BaseEdge, Controls, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type EdgeProps,
} from "@xyflow/react";
import { useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import { ROOT_ID } from "@/lib/org/build-org";
import { CARD, type Placed } from "@/lib/org/layout";
import type { OrgModel, OrgNode } from "@/lib/org/types";
import { useMovingCards, type ViewIntent } from "./hooks/use-moving-cards";
import { CardContext, OrgCard, type CardActions, type CardNode } from "./OrgCard";

type Props = Omit<CardActions, "canToggle"> & {
  /** Everyone, so a card can name a manager who is hidden, and cards can fold back into them. */
  model: OrgModel;
  /** The part being drawn, with its own team counts. */
  chart: OrgModel;
  placed: Placed[];
  /** Name of the department being shown on its own, if any. */
  filter: string | null;
  intent: ViewIntent | null;
};

/** Right-angled connector. Stacked cards are reached through the gap on their left. */
function Connector({ sourceX, sourceY, targetX, targetY, targetPosition, style }: EdgeProps) {
  const bus = sourceY + 40;
  const path =
    targetPosition === Position.Left
      ? `M${sourceX} ${sourceY}V${bus}H${targetX - 16}V${targetY}H${targetX}`
      : `M${sourceX} ${sourceY}V${bus}H${targetX}V${targetY}`;
  return <BaseEdge path={path} style={{ ...style, stroke: "var(--color-connector)", strokeWidth: 1.5 }} />;
}

const nodeTypes = { card: OrgCard };
const edgeTypes = { connector: Connector };

function Canvas({ model, chart, placed, intent, expanded, selectedId, filter, onSelect, onToggle }: Props) {
  const t = useTranslations("chart");
  const flow = useReactFlow();
  const container = useRef<HTMLDivElement>(null);
  const cards = useMovingCards(model, placed, intent, container);

  const actions = useMemo(
    () => ({ expanded, selectedId, canToggle: !filter, onSelect, onToggle }),
    [expanded, selectedId, filter, onSelect, onToggle],
  );

  /** Kept separate from positions, so card content stays the same object while it moves. */
  const content = useMemo(() => {
    const reportsTo = ({ parentId }: OrgNode) => {
      const parent = parentId ? model.nodes[parentId] : null;
      if (!parent || parent.kind === "company") return t("noManager");
      return parent.kind === "attention" ? t("unresolvedManager") : t("reportsTo", { manager: parent.label });
    };
    const content = new Map(Object.values(model.nodes).map((node) => [node.id, { node: chart.nodes[node.id] ?? node, reportsTo: reportsTo(node) }]));
    // With a filter, the top card stands for the department instead of the company.
    if (filter) content.set(ROOT_ID, { node: { ...model.nodes[ROOT_ID], label: filter, total: placed.length - 1 }, reportsTo: "" });
    return content;
  }, [model, chart, placed, filter, t]);

  const nodes = cards.flatMap<CardNode>(({ id, x, y, opacity }) => {
    const data = content.get(id);
    // Without `measured`, React Flow forgets where lines attach on every frame and hides them.
    return data ? [{ id, type: "card", position: { x, y }, ...CARD, measured: CARD, data, style: { opacity } }] : [];
  });
  const edges = cards.flatMap<Edge>(({ id, parentId, stacked, opacity }) =>
    parentId ? [{ id, type: "connector", source: parentId, target: id, targetHandle: stacked ? "left" : "top", style: { opacity } }] : [],
  );

  /** React Flow has its own English text. Its hints about selecting and deleting cards do not apply here. */
  const controlLabels = useMemo(
    () => ({
      "node.a11yDescription.default": "",
      "node.a11yDescription.keyboardDisabled": "",
      "edge.a11yDescription.default": "",
      "controls.ariaLabel": t("controls"),
      "controls.zoomIn.ariaLabel": t("zoomIn"),
      "controls.zoomOut.ariaLabel": t("zoomOut"),
      "controls.fitView.ariaLabel": t("fit"),
    }),
    [t],
  );

  /** Opens with the company at the top and readable cards, instead of shrinking the whole tree to fit. */
  const openAtTop = () => {
    const root = placed.find((p) => p.id === ROOT_ID)!;
    const zoom = 0.85;
    const width = container.current?.clientWidth ?? 0;
    void flow.setViewport({ x: width / 2 - (root.x + CARD.width / 2) * zoom, y: 32 - root.y * zoom, zoom });
  };

  return (
    <CardContext value={actions}>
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
        aria-label={t("label")}
        ariaLabelConfig={controlLabels}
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
