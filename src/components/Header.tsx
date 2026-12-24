import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ROOT_ID } from "@/lib/org/build-org";
import { NO_DEPARTMENT } from "@/lib/org/layout";
import type { OrgModel } from "@/lib/org/types";

type Props = {
  model: OrgModel;
  fetchedAt: string;
  source: "live" | "snapshot";
  department: string;
  onDepartment: (department: string) => void;
  showLeft: boolean;
  onShowLeft: (show: boolean) => void;
  /** The search box and the Data health button. */
  search: ReactNode;
  health: ReactNode;
};

export function Header({ model, fetchedAt, source, department, onDepartment, showLeft, onShowLeft, search, health }: Props) {
  const t = useTranslations();
  const format = useFormatter();
  const { headcount, joining, left, unknown } = model;
  const summary = t("header.summary", { current: headcount - joining - left - unknown, joining, left, unknown });
  const time = format.dateTime(new Date(fetchedAt), { dateStyle: "medium", timeStyle: "short" });

  return (
    <header className="z-20 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-white px-4 py-3 md:px-6">
      <div className="me-auto min-w-0">
        <h1 className="truncate text-lg leading-tight font-semibold">{model.nodes[ROOT_ID].label}</h1>
        <p className="text-xs text-muted">{t(`header.${source}`, { summary, time })}</p>
      </div>
      {search}
      <select
        value={department}
        onChange={(event) => onDepartment(event.target.value)}
        aria-label={t("header.departmentFilter")}
        className="h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm sm:flex-none"
      >
        <option value="">{t("header.allDepartments")}</option>
        {model.departments.map((name) => (
          <option key={name}>{name}</option>
        ))}
        <option value={NO_DEPARTMENT}>{t("missing.department")}</option>
      </select>
      {left > 0 && (
        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" checked={showLeft} onChange={(event) => onShowLeft(event.target.checked)} className="size-4 accent-accent" />
          {t("header.showLeft")}
        </label>
      )}
      {health}
    </header>
  );
}
