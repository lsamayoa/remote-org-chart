import type { Lifecycle } from "./types";

/** Remote's own field names, because the rules depend on what each field really means there. */
type EmploymentStatus = {
  status: string | null;
  employment_lifecycle_stage: string | null;
  termination_date: string | null;
  provisional_start_date: string | null;
};

/** Every status Remote documents for the time before someone is active. */
const BEFORE_ACTIVE = new Set([
  "created", "created_awaiting_reserve", "created_reserve_paid", "pre_hire", "initiated", "invited", "eligibility_check",
  "job_title_review", "pending", "pending_post_self_enrollment_actions", "review",
]);

/** Where someone is in their employment on a given day. Dates are YYYY-MM-DD, so they compare as text. */
export function lifecycleOf(e: EmploymentStatus, today: string): Lifecycle {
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
  // Guessing would show something wrong without anyone noticing, so a missing or new status is flagged instead.
  return BEFORE_ACTIVE.has(e.status ?? "") ? "onboarding" : "unknown";
}
