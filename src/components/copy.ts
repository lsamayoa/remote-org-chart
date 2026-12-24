import type { IssueKind, Lifecycle } from "@/lib/org/types";

export const LIFECYCLE_LABEL: Partial<Record<Lifecycle, string>> = {
  upcoming: "Not started",
  onboarding: "Onboarding",
  leaving: "Leaving",
  offboarded: "Employment ended",
};

export const ISSUE_COPY: Record<IssueKind, { title: string; help: string }> = {
  "departed-manager": {
    title: "Reporting to someone who has left",
    help: "Their manager's employment has ended. Assign a new manager in Remote.",
  },
  "leaving-manager": {
    title: "Manager is leaving",
    help: "Their manager has an end date. Plan who takes over.",
  },
  loop: { title: "Circular reporting line", help: "These people manage each other, so no one is at the top." },
  "unknown-manager": { title: "Manager not found", help: "The listed manager is not in the data Remote returned." },
  "archived-manager": { title: "Manager is archived", help: "Assign a new manager in Remote." },
  "still-active": {
    title: "Left, but still marked active",
    help: "Their status is active although their employment has ended.",
  },
  "start-overdue": {
    title: "Start date passed, still onboarding",
    help: "Finish onboarding or correct the start date in Remote.",
  },
  "no-manager": {
    title: "No manager assigned",
    help: "This is expected for whoever leads the company. Check everyone else.",
  },
  "no-department": { title: "No department", help: "They won't appear when you filter by a department." },
  "no-title": { title: "No job title", help: "Add a title in Remote." },
};
