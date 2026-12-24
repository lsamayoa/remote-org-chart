"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ancestorsOf } from "@/lib/org/build-org";
import type { OrgModel, OrgNode } from "@/lib/org/types";
import { ISSUE_COPY, LIFECYCLE_LABEL } from "./copy";

type Select = (id: string) => void;

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Moves keyboard and screen reader users into the panel when it opens or shows someone else.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [title]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Escape already has a meaning in the search box and the department list.
      if (event.key === "Escape" && !(event.target as Element).closest?.("input, select")) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside
      aria-label={title}
      className="panel-in absolute inset-x-0 bottom-0 z-10 max-h-[60%] overflow-y-auto rounded-t-xl border-t border-line bg-white p-5 shadow-lg md:static md:max-h-none md:w-90 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:shadow-none"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 ref={heading} tabIndex={-1} className="text-lg leading-snug font-semibold outline-none">{title}</h2>
        <button onClick={onClose} className="-mr-2 rounded px-2 py-1 text-sm text-muted hover:text-ink">
          Close
        </button>
      </div>
      {children}
    </aside>
  );
}

function PersonLink({ node, onSelect }: { node: OrgNode; onSelect: Select }) {
  return (
    <button onClick={() => onSelect(node.id)} className="block w-full rounded px-2 py-1.5 text-left hover:bg-accent-soft">
      <span className="block text-sm font-medium">{node.label}</span>
      <span className="block text-xs text-muted">{node.person?.title ?? "No job title"}</span>
    </button>
  );
}

export function PersonPanel({ model, id, onSelect, onClose }: { model: OrgModel; id: string; onSelect: Select; onClose: () => void }) {
  const node = model.nodes[id];
  const person = node.person!;
  const issues = model.issues.filter((issue) => issue.personIds.includes(id));
  const details = [
    ...(person.fullName ? [["Full name", person.fullName]] : []),
    ["Title", person.title],
    ["Department", person.department],
    ["Country", person.country],
    ["Status", LIFECYCLE_LABEL[person.lifecycle] ?? "Active"],
  ];

  return (
    <Panel title={node.label} onClose={onClose}>
      <dl className="grid grid-cols-[6.5rem_1fr] gap-y-2 text-sm">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd>{value ?? "Not provided"}</dd>
          </div>
        ))}
      </dl>

      {issues.length > 0 && (
        <ul className="mt-5 space-y-2">
          {issues.map(({ kind }) => (
            <li key={kind} className="rounded-md bg-warn-soft p-3 text-sm">
              <strong className="block font-semibold text-warn">{ISSUE_COPY[kind].title}</strong>
              {ISSUE_COPY[kind].help}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mt-6 mb-2 text-sm font-semibold">Reporting line</h3>
      <ol className="border-l-2 border-line pl-2">
        {ancestorsOf(model, id).map((above) => (
          <li key={above.id}>
            {above.person ? <PersonLink node={above} onSelect={onSelect} /> : <span className="block px-2 py-1.5 text-sm text-muted">{above.label}</span>}
          </li>
        ))}
        <li className="px-2 py-1.5 text-sm font-semibold text-accent">{node.label}</li>
      </ol>

      <h3 className="mt-6 mb-2 text-sm font-semibold">Direct reports ({node.childIds.length})</h3>
      {node.childIds.length === 0 && <p className="text-sm text-muted">No one reports to {node.label}.</p>}
      <ul>
        {node.childIds.map((child) => (
          <li key={child}>
            <PersonLink node={model.nodes[child]} onSelect={onSelect} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function HealthPanel({ model, skipped, onSelect, onClose }: { model: OrgModel; skipped: number; onSelect: Select; onClose: () => void }) {
  return (
    <Panel title="Data health" onClose={onClose}>
      <p className="mb-4 text-sm text-muted">Records in Remote that make the chart incomplete or misleading.</p>
      {model.issues.length === 0 && skipped === 0 && <p className="text-sm">No problems found.</p>}
      {skipped > 0 && (
        <p className="mb-3 rounded-md bg-warn-soft p-3 text-sm">
          {skipped} {skipped === 1 ? "record was" : "records were"} unreadable and left out of the chart.
        </p>
      )}
      {model.issues.map(({ kind, personIds }, index) => (
        <details key={kind} open={index === 0} className="border-t border-line py-3">
          <summary className="cursor-pointer text-sm font-semibold">
            {ISSUE_COPY[kind].title} <span className="font-normal text-muted">({personIds.length})</span>
          </summary>
          <p className="mt-1 mb-2 text-sm text-muted">{ISSUE_COPY[kind].help}</p>
          <ul>
            {personIds.map((id) => (
              <li key={id}>
                <PersonLink node={model.nodes[id]} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </details>
      ))}
    </Panel>
  );
}
