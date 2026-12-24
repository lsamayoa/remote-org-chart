import type { IssueKind, Lifecycle } from "../lib/org/types";
import { formatters } from "./format";

// British formats put the day first with the month as a word, which reads the same everywhere.
const format = formatters("en-GB");
const { number, plural, list } = format;

const people = (count: number) => plural(count, { one: "# person", other: "# people" });

const status: Record<Lifecycle, string> = {
  active: "Active",
  upcoming: "Not started",
  onboarding: "Onboarding",
  leaving: "Leaving",
  offboarded: "Employment ended",
  archived: "Archived",
};

const issues: Record<IssueKind, { title: string; help: string }> = {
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

/**
 * All text the app shows. Messages with values are functions that return a whole sentence,
 * because other languages put the words in a different order.
 */
export const en = {
  lang: "en",
  dir: "ltr" as "ltr" | "rtl",
  format,
  status,
  issues,

  page: { title: "Org chart", description: "Who reports to whom, using live data from Remote." },
  error: {
    title: "The org chart could not be shown",
    help: "Something went wrong while preparing it. Trying again usually fixes this.",
    retry: "Try again",
  },

  people,
  missing: { name: "Name missing", managerName: "Unnamed manager", title: "No job title", department: "No department", value: "Not provided" },

  header: {
    /** Counts that are zero are left out, except for current people. */
    summary: (current: number, joining: number, left: number) =>
      list([
        plural(current, { one: "# current person", other: "# current people" }),
        ...(joining ? [plural(joining, { other: "# joining" })] : []),
        ...(left ? [plural(left, { other: "# left" })] : []),
      ]),
    updated: (summary: string, time: string) => `${summary}. Updated from Remote ${time}`,
    savedCopy: (summary: string, time: string) => `${summary}. Saved copy from ${time}`,
    departmentFilter: "Filter by department",
    allDepartments: "All departments",
  },
  notice: {
    savedCopy: "Live data from Remote isn't available right now, so this is a saved copy. It may be out of date.",
    oldData: "This data is more than 15 minutes old. Updates from Remote may be failing. This page keeps checking.",
    empty: "Remote returned no current employees for this company.",
  },

  search: {
    label: "Search by name or title",
    none: "No one matches that name or title.",
    found: (count: number) => plural(count, { other: "# found" }),
    tooMany: (shown: number, count: number) => `Showing ${number(shown)} of ${number(count)}. Keep typing to narrow it down.`,
  },

  chart: {
    label: "Organization chart",
    controls: "Chart controls",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Fit to screen",
    attention: "Needs attention",
    attentionHelp: "Reporting line needs fixing",
    externalManager: "Manager outside Remote",
    reportsTo: (manager: string) => `Reports to ${manager}`,
    unresolvedManager: "Reports to an unresolved manager",
    noManager: "No manager assigned",
    expand: (name: string, count: number) => `Expand ${name}, ${people(count)}`,
    collapse: (name: string, count: number) => `Collapse ${name}, ${people(count)}`,
  },

  panel: {
    close: "Close",
    fullName: "Full name",
    title: "Title",
    department: "Department",
    country: "Country",
    status: "Status",
    reportingLine: "Reporting line",
    directReports: (count: number) => `Direct reports (${number(count)})`,
    noReports: (name: string) => `No one reports to ${name}.`,
  },
  health: {
    title: "Data health",
    intro: "Records in Remote that make the chart incomplete or misleading.",
    none: "No problems found.",
    unreadable: (count: number) =>
      plural(count, { one: "# record was unreadable and left out of the chart.", other: "# records were unreadable and left out of the chart." }),
  },
};
