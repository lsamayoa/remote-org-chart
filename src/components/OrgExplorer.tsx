"use client";

import { useMemo, useState } from "react";
import { ancestorsOf, ROOT_ID } from "@/lib/org/build-org";
import { layoutTree, NO_DEPARTMENT, visibleTree } from "@/lib/org/layout";
import type { OrgModel } from "@/lib/org/types";
import { OrgCanvas, type ViewIntent } from "./OrgCanvas";
import { Search } from "./Search";
import { HealthPanel, PersonPanel } from "./SidePanel";

type Props = { model: OrgModel; skipped: number; fetchedAt: string; source: "live" | "snapshot" };

/** Fixed locale and time zone, so the server and browser render the same text. */
const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function OrgExplorer({ model, skipped, fetchedAt, source }: Props) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set([ROOT_ID, model.nodes[ROOT_ID].childIds[0]].filter(Boolean)),
  );
  const [department, setDepartment] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showHealth, setShowHealth] = useState(false);
  const [intent, setIntent] = useState<ViewIntent | null>(null);

  const placed = useMemo(() => layoutTree(visibleTree(model, expanded, department || null)), [model, expanded, department]);
  // A background refresh can remove the selected person.
  const selected = selectedId && model.nodes[selectedId] ? selectedId : null;
  const summary = [
    `${model.headcount - model.joining - model.left} current people`,
    model.joining > 0 && `${model.joining} joining`,
    model.left > 0 && `${model.left} left`,
  ].filter(Boolean).join(", ");
  const issueCount = model.issues.reduce((sum, issue) => sum + issue.personIds.length, skipped);

  const select = (id: string) => {
    if (department && !placed.some((p) => p.id === id)) setDepartment("");
    setExpanded((open) => new Set([...open, ...ancestorsOf(model, id).map((node) => node.id)]));
    setSelectedId(id);
    setShowHealth(false);
    setIntent({ type: "center", id });
  };

  const toggle = (id: string) => {
    setExpanded((open) => {
      const next = new Set(open);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    setIntent({ type: "hold", id });
  };

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-20 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-white px-4 py-3 md:px-6">
        <div className="mr-auto min-w-0">
          <h1 className="truncate text-lg leading-tight font-semibold">{model.nodes[ROOT_ID].label}</h1>
          <p className="text-xs text-muted">
            {summary}. {source === "live" ? "Updated from Remote" : "Saved copy from"} {when.format(new Date(fetchedAt))} UTC
          </p>
        </div>
        <Search model={model} onSelect={select} />
        <select
          value={department}
          onChange={(event) => {
            setDepartment(event.target.value);
            setIntent({ type: "fit" });
          }}
          aria-label="Filter by department"
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm sm:flex-none"
        >
          <option value="">All departments</option>
          {model.departments.map((name) => (
            <option key={name}>{name}</option>
          ))}
          <option value={NO_DEPARTMENT}>No department</option>
        </select>
        <button
          onClick={() => {
            setShowHealth(!showHealth);
            setSelectedId(null);
          }}
          aria-expanded={showHealth}
          className="h-10 rounded-md border border-line bg-white px-3 text-sm font-medium hover:border-accent"
        >
          Data health
          {issueCount > 0 && <span className="ml-2 rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold text-warn">{issueCount}</span>}
        </button>
      </header>

      {source === "snapshot" && (
        <p role="status" className="bg-warn-soft px-4 py-2 text-sm text-warn md:px-6">
          Live data from Remote isn&apos;t available right now, so this is a saved copy. It may be out of date.
        </p>
      )}

      <div className="relative flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          {model.headcount === 0 ? (
            <p className="p-8 text-muted">Remote returned no current employees for this company.</p>
          ) : (
            <OrgCanvas
              model={model}
              placed={placed}
              expanded={expanded}
              selectedId={selected}
              filter={department === NO_DEPARTMENT ? "No department" : department || null}
              intent={intent}
              onSelect={select}
              onToggle={toggle}
            />
          )}
        </main>
        {selected && <PersonPanel model={model} id={selected} onSelect={select} onClose={() => setSelectedId(null)} />}
        {showHealth && <HealthPanel model={model} skipped={skipped} onSelect={select} onClose={() => setShowHealth(false)} />}
      </div>
    </div>
  );
}
