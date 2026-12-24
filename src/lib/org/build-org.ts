import { t } from "../../i18n";
import type { Issue, IssueKind, OrgData, OrgModel, OrgNode, Person } from "./types";

export const ROOT_ID = "company";
export const ATTENTION_ID = "attention";

/** Finds everyone who is part of a reporting loop, but not people who merely report into one. */
export function findLoopMembers(people: Map<string, Person>): Set<string> {
  const done = new Set<string>();
  const members = new Set<string>();

  for (const start of people.keys()) {
    const path: string[] = [];
    const position = new Map<string, number>();
    let id: string | undefined = start;

    while (id && people.has(id) && !done.has(id) && !position.has(id)) {
      position.set(id, path.length);
      path.push(id);
      const manager: Person["manager"] = people.get(id)!.manager;
      id = manager.kind === "internal" ? manager.id : undefined;
    }
    // Coming back to someone on this path closes a loop, starting at their position.
    if (id && position.has(id)) path.slice(position.get(id)).forEach((m) => members.add(m));
    path.forEach((visited) => done.add(visited));
  }
  return members;
}

/**
 * Turns a flat list of people into one tree under the company.
 * Every current person appears exactly once, however broken their manager link is.
 */
export function buildOrg(data: Pick<OrgData, "company" | "people">): OrgModel {
  const everyone = new Map(data.people.map((p) => [p.id, p]));
  const current = new Map([...everyone].filter(([, p]) => p.lifecycle !== "archived"));
  const loops = findLoopMembers(current);

  const nodes: Record<string, OrgNode> = {
    [ROOT_ID]: { id: ROOT_ID, kind: "company", label: data.company, parentId: null, childIds: [], total: 0 },
  };
  const found = new Map<IssueKind, string[]>();
  const flag = (kind: IssueKind, id: string) => found.set(kind, [...(found.get(kind) ?? []), id]);

  /** Groups are created on demand, so a clean org has no empty "Needs attention" card. */
  const group = (id: string, kind: "attention" | "external", label: string) => {
    nodes[id] ??= { id, kind, label, parentId: ROOT_ID, childIds: [], total: 0 };
    return id;
  };
  const needsAttention = (kind: IssueKind, id: string) => {
    flag(kind, id);
    return group(ATTENTION_ID, "attention", t.chart.attention);
  };

  const findParent = ({ id, manager, lifecycle }: Person): string => {
    if (manager.kind === "none") {
      flag("no-manager", id);
      return ROOT_ID;
    }
    if (manager.kind === "external") return group(`external:${manager.key}`, "external", manager.name);
    if (loops.has(id)) return needsAttention("loop", id);

    const boss = everyone.get(manager.id);
    if (!boss) return needsAttention("unknown-manager", id);
    if (boss.lifecycle === "archived") return needsAttention("archived-manager", id);
    // Someone who has left does not need a new manager.
    if (lifecycle !== "offboarded") {
      if (boss.lifecycle === "offboarded") flag("departed-manager", id);
      if (boss.lifecycle === "leaving") flag("leaving-manager", id);
    }
    return boss.id;
  };

  for (const person of current.values()) {
    nodes[person.id] = {
      id: person.id,
      kind: "person",
      label: person.name,
      person,
      parentId: findParent(person),
      childIds: [],
      total: 0,
    };
    if (person.lifecycle === "offboarded") flag("still-active", person.id);
    if (person.startOverdue) flag("start-overdue", person.id);
    if (!person.department) flag("no-department", person.id);
    if (!person.title) flag("no-title", person.id);
  }

  for (const node of Object.values(nodes)) if (node.parentId) nodes[node.parentId].childIds.push(node.id);

  const countBelow = (node: OrgNode): number =>
    (node.total = node.childIds.reduce((sum, id) => {
      const child = nodes[id];
      return sum + countBelow(child) + (child.kind === "person" ? 1 : 0);
    }, 0));
  countBelow(nodes[ROOT_ID]);

  // Largest teams first, then by name, so the order is stable between refreshes.
  for (const node of Object.values(nodes)) {
    node.childIds.sort(
      (a, b) => nodes[b].total - nodes[a].total || t.format.compareNames(nodes[a].label, nodes[b].label) || (a < b ? -1 : 1),
    );
  }

  const order: IssueKind[] = [
    "departed-manager", "leaving-manager", "loop", "unknown-manager", "archived-manager",
    "still-active", "start-overdue", "no-manager", "no-department", "no-title",
  ];
  const issues: Issue[] = order.flatMap((kind) => (found.has(kind) ? [{ kind, personIds: found.get(kind)! }] : []));
  const departments = [...new Set([...current.values()].flatMap((p) => p.department ?? []))].sort(t.format.compareNames);

  const count = (...states: Person["lifecycle"][]) => [...current.values()].filter((p) => states.includes(p.lifecycle)).length;

  return {
    rootId: ROOT_ID,
    nodes,
    issues,
    departments,
    headcount: current.size,
    joining: count("upcoming", "onboarding"),
    left: count("offboarded"),
  };
}

/** Ancestors from the top of the company down to, but not including, the given node. */
export function ancestorsOf(model: OrgModel, id: string): OrgNode[] {
  const chain: OrgNode[] = [];
  for (let up = model.nodes[id]?.parentId; up; up = model.nodes[up].parentId) chain.unshift(model.nodes[up]);
  return chain;
}
