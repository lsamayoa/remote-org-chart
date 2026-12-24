import { findIssues, type Link } from "./issues";
import type { OrgData, OrgModel, OrgNode, Person } from "./types";

export const ROOT_ID = "company";
export const ATTENTION_ID = "attention";

/** The words the chart needs, in the visitor's language. The locale decides how names are sorted. */
export type ChartText = { locale: string; needsAttention: string; missingName: string; missingManagerName: string };

const managerId = (person: Person | undefined) => (person?.manager.kind === "internal" ? person.manager.id : undefined);

/** True for someone who ends up at themselves by going up the managers, but not for people who report into a loop. */
export function isInLoop(id: string, people: Map<string, Person>): boolean {
  const seen = new Set<string>();
  let up = managerId(people.get(id));
  while (up && up !== id && !seen.has(up)) {
    seen.add(up);
    up = managerId(people.get(up));
  }
  return up === id;
}

/**
 * Turns a flat list of people into one tree under the company.
 * Every current person appears exactly once, however broken their manager link is.
 */
export function buildOrg(data: Pick<OrgData, "company" | "people">, text: ChartText): OrgModel {
  const everyone = new Map(data.people.map((person) => [person.id, person]));
  const current = new Map([...everyone].filter(([, person]) => person.lifecycle !== "archived"));
  const links = [...current.values()].map((person): Link => ({
    person,
    boss: everyone.get(managerId(person) ?? ""),
    inLoop: isInLoop(person.id, current),
  }));

  const nodes: Record<string, OrgNode> = {};
  /** Adds a card once. Groups are added when first needed, so a clean org has no "Needs attention" card. */
  const add = (id: string, kind: OrgNode["kind"], label: string, parentId: string | null, person?: Person) => {
    nodes[id] ??= { id, kind, label, person, parentId, childIds: [], total: 0 };
    return id;
  };
  const parentOf = ({ person: { manager }, boss, inLoop }: Link) => {
    if (manager.kind === "none") return ROOT_ID;
    if (manager.kind === "external") return add(`external:${manager.key}`, "external", manager.name ?? text.missingManagerName, ROOT_ID);
    if (inLoop || !boss || boss.lifecycle === "archived") return add(ATTENTION_ID, "attention", text.needsAttention, ROOT_ID);
    return boss.id;
  };

  add(ROOT_ID, "company", data.company, null);
  for (const link of links) add(link.person.id, "person", link.person.name ?? text.missingName, parentOf(link), link.person);
  arrange(nodes, text.locale);

  const count = (...states: Person["lifecycle"][]) => links.filter(({ person }) => states.includes(person.lifecycle)).length;
  return {
    rootId: ROOT_ID,
    nodes,
    issues: findIssues(links),
    departments: [...new Set(links.flatMap(({ person }) => person.department ?? []))].sort(new Intl.Collator(text.locale).compare),
    headcount: links.length,
    joining: count("upcoming", "onboarding"),
    left: count("offboarded"),
    unknown: count("unknown"),
  };
}

/** Lists each card under its parent, counts every team, and puts the largest teams first, then sorts by name. */
function arrange(nodes: Record<string, OrgNode>, locale: string) {
  const { compare } = new Intl.Collator(locale);
  for (const node of Object.values(nodes)) if (node.parentId) nodes[node.parentId].childIds.push(node.id);

  // The ID settles a tie, so the order is stable between refreshes.
  const byTeamSize = (a: string, b: string) =>
    nodes[b].total - nodes[a].total || compare(nodes[a].label, nodes[b].label) || (a < b ? -1 : 1);
  /** Counts and sorts from the bottom up, and returns how many people this card and its team add. */
  const finish = (node: OrgNode): number => {
    for (const id of node.childIds) node.total += finish(nodes[id]);
    node.childIds.sort(byTeamSize);
    return node.total + (node.person ? 1 : 0);
  };
  finish(nodes[ROOT_ID]);
}

export const hasLeft = (node: OrgNode) => node.person?.lifecycle === "offboarded";

/**
 * The same chart without people who left. Whoever reported to them moves directly under the company,
 * because a line to a more distant manager would be wrong.
 */
export function withoutPeopleWhoLeft(model: OrgModel, locale: string): OrgModel {
  const stays = (node: OrgNode) => !hasLeft(node);
  // A group card with nobody left in it goes too.
  const kept = Object.values(model.nodes).filter(
    (node) => stays(node) && (node.person || node.id === ROOT_ID || node.childIds.some((id) => stays(model.nodes[id]))),
  );
  const nodes = Object.fromEntries(
    kept.map((node): [string, OrgNode] => {
      const parentId = node.parentId && hasLeft(model.nodes[node.parentId]) ? ROOT_ID : node.parentId;
      return [node.id, { ...node, parentId, childIds: [], total: 0 }];
    }),
  );
  arrange(nodes, locale);
  return { ...model, nodes };
}

/** Ancestors from the top of the company down to, but not including, the given node. */
export function ancestorsOf(model: OrgModel, id: string): OrgNode[] {
  const chain: OrgNode[] = [];
  for (let up = model.nodes[id]?.parentId; up; up = model.nodes[up].parentId) chain.unshift(model.nodes[up]);
  return chain;
}
