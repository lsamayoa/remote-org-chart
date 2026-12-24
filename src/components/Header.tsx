import type { ReactNode } from "react";
import { t } from "@/i18n";
import { ROOT_ID } from "@/lib/org/build-org";
import { NO_DEPARTMENT } from "@/lib/org/layout";
import type { OrgModel } from "@/lib/org/types";

type Props = {
  model: OrgModel;
  fetchedAt: string;
  source: "live" | "snapshot";
  department: string;
  onDepartment: (department: string) => void;
  /** The search box and the Data health button. */
  search: ReactNode;
  health: ReactNode;
};

export function Header({ model, fetchedAt, source, department, onDepartment, search, health }: Props) {
  const summary = t.header.summary(model.headcount - model.joining - model.left, model.joining, model.left);
  const updated = source === "live" ? t.header.updated : t.header.savedCopy;

  return (
    <header className="z-20 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line bg-white px-4 py-3 md:px-6">
      <div className="me-auto min-w-0">
        <h1 className="truncate text-lg leading-tight font-semibold">{model.nodes[ROOT_ID].label}</h1>
        <p className="text-xs text-muted">{updated(summary, t.format.dateTime(fetchedAt))}</p>
      </div>
      {search}
      <select
        value={department}
        onChange={(event) => onDepartment(event.target.value)}
        aria-label={t.header.departmentFilter}
        className="h-10 min-w-0 flex-1 rounded-md border border-line bg-white px-3 text-sm sm:flex-none"
      >
        <option value="">{t.header.allDepartments}</option>
        {model.departments.map((name) => (
          <option key={name}>{name}</option>
        ))}
        <option value={NO_DEPARTMENT}>{t.missing.department}</option>
      </select>
      {health}
    </header>
  );
}
