import { z } from "zod";
import { t } from "../../i18n";
import type { Lifecycle, ManagerRef, Person } from "../org/types";

/** Blank strings are treated as missing. A field of the wrong type is also treated as missing. */
const text = z
  .string()
  .nullish()
  .catch(null)
  .transform((value) => value?.trim() || null);

/** Only `id` is essential. Zod drops every field not listed here, including the sensitive ones. */
const employment = z.object({
  id: z.string().min(1),
  full_name: text,
  // The rest of this section is private, so only the preferred name is read.
  personal_details: z.object({ full_preferred_name: text }).nullish().catch(null),
  job_title: text,
  department: text,
  country: z.object({ name: text }).nullish().catch(null),
  status: text,
  employment_lifecycle_stage: text,
  termination_date: text,
  provisional_start_date: text,
  manager: text,
  manager_email: text,
  manager_employment_id: text,
});
type Employment = z.infer<typeof employment>;

type LifecycleFields = Pick<Employment, "status" | "employment_lifecycle_stage" | "termination_date" | "provisional_start_date">;

export function lifecycleOf(e: LifecycleFields, today: string): Lifecycle {
  if (e.status === "archived" || e.status === "deleted") return "archived";
  if (e.status === "active" || e.status === "offboarding") {
    // An end date from before the start date is left over from earlier employment, as with a rehire.
    const stale = e.termination_date && e.provisional_start_date && e.termination_date < e.provisional_start_date;
    const endDate = stale ? null : e.termination_date;
    // Remote can report `active` for someone whose employment has already ended.
    if (e.employment_lifecycle_stage === "offboarded" || (endDate && endDate < today)) return "offboarded";
    // Remote also reports `active` once paperwork is done, which can be weeks before the first day.
    if (e.provisional_start_date && e.provisional_start_date > today) return "upcoming";
    return e.status === "offboarding" || endDate ? "leaving" : "active";
  }
  // Everything else (created, invited, review, pre_hire, ...) happens before someone is active.
  return "onboarding";
}

/** Reduces raw Remote records to chart fields. One bad record never breaks the whole chart. */
export function projectEmployments(raw: unknown[], today = new Date().toISOString().slice(0, 10)) {
  const people = new Map<string, Person>();
  // Emails identify external managers here, but only a neutral key is passed on.
  const externalKeys = new Map<string, string>();
  let skipped = 0;

  const managerOf = (e: Employment): ManagerRef => {
    if (e.manager_employment_id) return { kind: "internal", id: e.manager_employment_id };
    const identity = (e.manager_email ?? e.manager)?.toLowerCase();
    if (!identity) return { kind: "none" };
    if (!externalKeys.has(identity)) externalKeys.set(identity, String(externalKeys.size + 1));
    return { kind: "external", key: externalKeys.get(identity)!, name: e.manager ?? t.missing.managerName };
  };

  for (const record of raw) {
    const parsed = employment.safeParse(record);
    if (!parsed.success) {
      skipped++;
      continue;
    }
    const e = parsed.data;
    const lifecycle = lifecycleOf(e, today);
    // Remote's own org chart shows the preferred name when there is one.
    const name = e.personal_details?.full_preferred_name ?? e.full_name ?? t.missing.name;
    people.set(e.id, {
      id: e.id,
      name,
      fullName: e.full_name === name ? null : e.full_name,
      title: e.job_title,
      department: e.department,
      country: e.country?.name ?? null,
      lifecycle,
      startOverdue: lifecycle === "onboarding" && !!e.provisional_start_date && e.provisional_start_date < today,
      manager: managerOf(e),
    });
  }
  return { people: [...people.values()], skipped };
}
