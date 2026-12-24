"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { ancestorsOf, hasLeft, ROOT_ID, withoutPeopleWhoLeft } from "@/lib/org/build-org";
import { inDepartment, layoutTree, NO_DEPARTMENT, visibleTree } from "@/lib/org/layout";
import type { OrgModel } from "@/lib/org/types";
import { Header } from "./Header";
import { focusCard } from "./hooks/focus-card";
import type { ViewIntent } from "./hooks/use-moving-cards";
import { useIsOld } from "./hooks/use-is-old";
import { OrgCanvas } from "./OrgCanvas";
import { Search } from "./Search";
import { HealthPanel, PersonPanel } from "./SidePanel";

type Props = { model: OrgModel; skipped: number; fetchedAt: string; source: "live" | "snapshot" };
/** Only one panel can be open at a time. */
type OpenPanel = { type: "person"; id: string } | { type: "health" } | null;

export function OrgExplorer({ model, skipped, fetchedAt, source }: Props) {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set([ROOT_ID, model.nodes[ROOT_ID].childIds[0]].filter(Boolean)),
  );
  const [department, setDepartment] = useState("");
  const [showLeft, setShowLeft] = useState(true);
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [intent, setIntent] = useState<ViewIntent | null>(null);
  const healthButton = useRef<HTMLButtonElement>(null);
  const isOld = useIsOld(fetchedAt);

  /** What the chart draws. Search, details and Data health always use everyone. */
  const chart = useMemo(() => (showLeft ? model : withoutPeopleWhoLeft(model, locale)), [model, showLeft, locale]);
  const placed = useMemo(() => layoutTree(visibleTree(chart, expanded, department || null)), [chart, expanded, department]);
  // A background refresh can remove the selected person.
  const selectedId = panel?.type === "person" && model.nodes[panel.id] ? panel.id : null;
  const showHealth = panel?.type === "health";
  const issueCount = model.issues.reduce((sum, issue) => sum + issue.personIds.length, skipped);

  const select = (id: string) => {
    // Whoever is chosen must be on the chart, so anything hiding them is turned off.
    if (department && !inDepartment(model.nodes[id], department)) setDepartment("");
    if (hasLeft(model.nodes[id])) setShowLeft(true);
    setExpanded((open) => new Set([...open, ...ancestorsOf(model, id).map((node) => node.id)]));
    setPanel({ type: "person", id });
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

  const filterBy = (name: string) => {
    setDepartment(name);
    setIntent({ type: "fit" });
  };

  const showPeopleWhoLeft = (show: boolean) => {
    setShowLeft(show);
    const chosenIsHidden = !show && !!selectedId && hasLeft(model.nodes[selectedId]);
    if (chosenIsHidden) setPanel(null);
    if (selectedId && !chosenIsHidden) setIntent({ type: "center", id: selectedId });
    else setIntent(department ? { type: "fit" } : { type: "hold", id: ROOT_ID });
  };

  /** Closing a panel returns keyboard focus to what it was about. */
  const closePanel = () => {
    setPanel(null);
    if (selectedId) focusCard(selectedId);
    else healthButton.current?.focus();
  };

  return (
    <div className="flex h-dvh flex-col">
      <Header
        model={model}
        fetchedAt={fetchedAt}
        source={source}
        department={department}
        onDepartment={filterBy}
        showLeft={showLeft}
        onShowLeft={showPeopleWhoLeft}
        search={<Search model={model} onSelect={select} />}
        health={
          <button
            ref={healthButton}
            onClick={() => setPanel(showHealth ? null : { type: "health" })}
            aria-expanded={showHealth}
            className="h-10 rounded-md border border-line bg-white px-3 text-sm font-medium hover:border-accent"
          >
            {t("health.title")}
            {issueCount > 0 && <span className="ms-2 rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold text-warn">{format.number(issueCount)}</span>}
          </button>
        }
      />

      {source === "snapshot" && <Notice text={t("notice.savedCopy")} />}
      {source === "live" && isOld && <Notice text={t("notice.oldData")} />}

      <div className="relative flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          {model.headcount === 0 ? (
            <p className="p-8 text-muted">{t("notice.empty")}</p>
          ) : (
            <OrgCanvas
              model={model}
              chart={chart}
              placed={placed}
              expanded={expanded}
              selectedId={selectedId}
              filter={department === NO_DEPARTMENT ? t("missing.department") : department || null}
              intent={intent}
              onSelect={select}
              onToggle={toggle}
            />
          )}
        </main>
        {selectedId && <PersonPanel model={model} id={selectedId} onSelect={select} onClose={closePanel} />}
        {showHealth && <HealthPanel model={model} skipped={skipped} onSelect={select} onClose={closePanel} />}
      </div>
    </div>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <p role="status" className="bg-warn-soft px-4 py-2 text-sm text-warn md:px-6">
      {text}
    </p>
  );
}
