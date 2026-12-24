"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import { ancestorsOf } from "@/lib/org/build-org";
import type { OrgModel, OrgNode } from "@/lib/org/types";

type Select = (id: string) => void;

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useTranslations();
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
      className="panel-in absolute inset-x-0 bottom-0 z-10 max-h-[60%] overflow-y-auto rounded-t-xl border-t border-line bg-white p-5 shadow-lg md:static md:max-h-none md:w-90 md:shrink-0 md:rounded-none md:border-t-0 md:border-s md:shadow-none"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 ref={heading} tabIndex={-1} className="text-lg leading-snug font-semibold outline-none">{title}</h2>
        <button onClick={onClose} className="-me-2 rounded px-2 py-1 text-sm text-muted hover:text-ink">
          {t("panel.close")}
        </button>
      </div>
      {children}
    </aside>
  );
}

function PersonLink({ node, onSelect }: { node: OrgNode; onSelect: Select }) {
  const t = useTranslations();
  return (
    <button onClick={() => onSelect(node.id)} className="block w-full rounded px-2 py-1.5 text-start hover:bg-accent-soft">
      <span className="block text-sm font-medium">{node.label}</span>
      <span className="block text-xs text-muted">{node.person?.title ?? t("missing.title")}</span>
    </button>
  );
}

export function PersonPanel({ model, id, onSelect, onClose }: { model: OrgModel; id: string; onSelect: Select; onClose: () => void }) {
  const t = useTranslations();
  const node = model.nodes[id];
  const person = node.person!;
  const issues = model.issues.filter((issue) => issue.personIds.includes(id));
  const details = [
    ...(person.fullName ? [[t("panel.fullName"), person.fullName]] : []),
    [t("panel.title"), person.title],
    [t("panel.department"), person.department],
    [t("panel.country"), person.country],
    [t("panel.status"), t(`status.${person.lifecycle}`)],
  ];

  return (
    <Panel title={node.label} onClose={onClose}>
      <dl className="grid grid-cols-[minmax(6.5rem,auto)_1fr] gap-y-2 text-sm">
        {details.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd>{value ?? t("missing.value")}</dd>
          </div>
        ))}
      </dl>

      {issues.length > 0 && (
        <ul className="mt-5 space-y-2">
          {issues.map(({ kind }) => (
            <li key={kind} className="rounded-md bg-warn-soft p-3 text-sm">
              <strong className="block font-semibold text-warn">{t(`issues.${kind}.title`)}</strong>
              {t(`issues.${kind}.help`)}
            </li>
          ))}
        </ul>
      )}

      <h3 className="mt-6 mb-2 text-sm font-semibold">{t("panel.reportingLine")}</h3>
      <ol className="border-s-2 border-line ps-2">
        {ancestorsOf(model, id).map((above) => (
          <li key={above.id}>
            {above.person ? <PersonLink node={above} onSelect={onSelect} /> : <span className="block px-2 py-1.5 text-sm text-muted">{above.label}</span>}
          </li>
        ))}
        <li className="px-2 py-1.5 text-sm font-semibold text-accent">{node.label}</li>
      </ol>

      <h3 className="mt-6 mb-2 text-sm font-semibold">{t("panel.directReports", { count: node.childIds.length })}</h3>
      {node.childIds.length === 0 && <p className="text-sm text-muted">{t("panel.noReports", { name: node.label })}</p>}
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
  const t = useTranslations();
  const format = useFormatter();
  return (
    <Panel title={t("health.title")} onClose={onClose}>
      <p className="mb-4 text-sm text-muted">{t("health.intro")}</p>
      {model.issues.length === 0 && skipped === 0 && <p className="text-sm">{t("health.none")}</p>}
      {skipped > 0 && (
        <p className="mb-3 rounded-md bg-warn-soft p-3 text-sm">
          {t("health.unreadable", { count: skipped })}
        </p>
      )}
      {model.issues.map(({ kind, personIds }, index) => (
        <details key={kind} open={index === 0} className="border-t border-line py-3">
          <summary className="cursor-pointer text-sm font-semibold">
            {t(`issues.${kind}.title`)} <span className="font-normal text-muted">({format.number(personIds.length)})</span>
          </summary>
          <p className="mt-1 mb-2 text-sm text-muted">{t(`issues.${kind}.help`)}</p>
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
