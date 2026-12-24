import type { Issue, IssueKind, Person } from "./types";

/** A person together with their manager. `boss` is missing when Remote returned nobody with that ID. */
export type Link = { person: Person; boss: Person | undefined; inLoop: boolean };

const hasManagerId = ({ person }: Link) => person.manager.kind === "internal";
/** Someone who has left does not need a new manager. */
const needsBoss = ({ person, inLoop }: Link) => person.lifecycle !== "offboarded" && !inLoop;

/** Everything Data health looks for, most urgent first. */
const CHECKS: [IssueKind, (link: Link) => boolean][] = [
  ["departed-manager", (link) => needsBoss(link) && link.boss?.lifecycle === "offboarded"],
  ["leaving-manager", (link) => needsBoss(link) && link.boss?.lifecycle === "leaving"],
  ["loop", (link) => link.inLoop],
  ["unknown-manager", (link) => hasManagerId(link) && !link.boss],
  ["archived-manager", (link) => link.boss?.lifecycle === "archived"],
  ["unknown-status", ({ person }) => person.lifecycle === "unknown"],
  ["status-not-updated", ({ person }) => person.lifecycle === "offboarded"],
  ["start-overdue", ({ person }) => person.startOverdue],
  ["no-manager", ({ person }) => person.manager.kind === "none"],
  ["no-department", ({ person }) => !person.department],
  ["no-title", ({ person }) => !person.title],
];

export function findIssues(links: Link[]): Issue[] {
  return CHECKS.map(([kind, applies]) => ({ kind, personIds: links.filter(applies).map(({ person }) => person.id) }))
    .filter((issue) => issue.personIds.length > 0);
}
