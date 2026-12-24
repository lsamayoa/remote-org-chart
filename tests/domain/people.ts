import { buildOrg } from "@/lib/org/build-org";
import type { IssueKind, ManagerRef, OrgModel, Person } from "@/lib/org/types";

export const TODAY = "2026-06-15";

export const under = (id: string): ManagerRef => ({ kind: "internal", id });
export const outside = (name: string, key = "1"): ManagerRef => ({ kind: "external", key, name });

/** A person with nothing wrong, so each test states only what it is about. */
export const person = (id: string, manager: ManagerRef = { kind: "none" }, extra: Partial<Person> = {}): Person => ({
  id, name: id, fullName: null, title: "Engineer", department: "Engineering", country: null, lifecycle: "active", startOverdue: false, manager, ...extra,
});

export const build = (...people: Person[]) => buildOrg({ company: "Acme", people });
export const flagged = (model: OrgModel, kind: IssueKind) => model.issues.find((issue) => issue.kind === kind)?.personIds;
