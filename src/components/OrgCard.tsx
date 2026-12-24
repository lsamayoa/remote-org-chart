import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { useFormatter, useTranslations } from "next-intl";
import { createContext, memo, useContext } from "react";
import { CARD } from "@/lib/org/layout";
import type { OrgNode, Person } from "@/lib/org/types";

export type CardNode = Node<{ node: OrgNode; reportsTo: string }, "card">;

/** What every card shares. Passed as context, because React Flow creates the cards itself. */
export type CardActions = {
  expanded: ReadonlySet<string>;
  selectedId: string | null;
  /** Teams cannot be opened or closed while the chart shows one department. */
  canToggle: boolean;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
};
export const CardContext = createContext<CardActions>(null!);

const BOX = "flex h-full w-full flex-col rounded-lg border px-3 py-2.5 text-start";
const LOOK: Record<OrgNode["kind"], string> = {
  company: "justify-center border-ink bg-ink text-white",
  attention: "justify-center border-warn bg-warn-soft",
  external: "justify-center border-dashed border-muted bg-canvas",
  person: "bg-white hover:border-accent",
};

/** Moving a card does not change its content, so it only redraws when its data does. */
export const OrgCard = memo(
  function OrgCard({ data: { node, reportsTo } }: NodeProps<CardNode>) {
    const t = useTranslations("chart");
    const { selectedId, canToggle, onSelect } = useContext(CardContext);
    const selected = selectedId === node.id;

    return (
      <div className="pointer-events-auto relative" style={CARD}>
        <Handle id="top" type="target" position={Position.Top} className="invisible" />
        <Handle id="left" type="target" position={Position.Left} className="invisible" />
        {node.person ? (
          <button
            onClick={() => onSelect(node.id)}
            data-person={node.id}
            aria-pressed={selected}
            className={`${BOX} ${LOOK.person} ${selected ? "border-accent ring-2 ring-accent" : "border-line"}`}
          >
            <PersonDetails name={node.label} person={node.person} reportsTo={reportsTo} />
          </button>
        ) : (
          <div className={`${BOX} ${LOOK[node.kind]}`}>
            <span className="line-clamp-1 text-sm font-semibold">{node.label}</span>
            <span className="text-xs opacity-80">{t(node.kind as Exclude<OrgNode["kind"], "person">, { count: node.total })}</span>
          </div>
        )}
        {canToggle && node.childIds.length > 0 && <ToggleTeam node={node} />}
        <Handle type="source" position={Position.Bottom} className="invisible" />
      </div>
    );
  },
  (before, after) => before.data === after.data,
);

function PersonDetails({ name, person, reportsTo }: { name: string; person: Person; reportsTo: string }) {
  const t = useTranslations();
  return (
    <>
      <span className="flex items-start gap-2">
        <span className="line-clamp-1 flex-1 text-sm font-semibold">{name}</span>
        {person.lifecycle !== "active" && (
          <span className="shrink-0 rounded bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold text-warn">{t(`status.${person.lifecycle}`)}</span>
        )}
      </span>
      <span className="line-clamp-1 text-xs">{person.title ?? t("missing.title")}</span>
      <span className="mt-1 line-clamp-1 text-[11px] text-muted">{person.department ?? t("missing.department")}</span>
      <span className="line-clamp-1 text-[11px] text-muted">{reportsTo}</span>
    </>
  );
}

function ToggleTeam({ node }: { node: OrgNode }) {
  const t = useTranslations("chart");
  const format = useFormatter();
  const { expanded, onToggle } = useContext(CardContext);
  const open = expanded.has(node.id);

  return (
    <button
      onClick={() => onToggle(node.id)}
      aria-expanded={open}
      aria-label={t(open ? "collapse" : "expand", { name: node.label, count: node.total })}
      className="absolute -bottom-3 left-1/2 flex h-6 min-w-11 -translate-x-1/2 items-center justify-center gap-1 rounded-full border border-accent bg-white px-2 text-xs font-semibold text-accent hover:bg-accent-soft"
    >
      {format.number(node.total)}
      <svg viewBox="0 0 10 6" className={`w-2 transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden>
        <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    </button>
  );
}
