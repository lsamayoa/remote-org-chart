/** Where a person is in their employment, reduced from several Remote fields. */
export type Lifecycle = "active" | "upcoming" | "onboarding" | "leaving" | "offboarded" | "archived" | "unknown";

export type ManagerRef =
  | { kind: "none" }
  | { kind: "internal"; id: string }
  /** Remote knows a manager's name or email, but that person is not managed through Remote. */
  | { kind: "external"; key: string; name: string | null };

/** The only employee data allowed to leave the server. */
export type Person = {
  id: string;
  /** The name they go by. */
  name: string | null;
  /** Their full name, only when it differs from `name`. */
  fullName: string | null;
  title: string | null;
  department: string | null;
  country: string | null;
  lifecycle: Lifecycle;
  /** Still onboarding although the planned start date has passed. */
  startOverdue: boolean;
  manager: ManagerRef;
};

export type OrgData = {
  company: string;
  people: Person[];
  /** Records that were too malformed to use. */
  skipped: number;
  fetchedAt: string;
};

export type OrgNode = {
  id: string;
  kind: "company" | "external" | "attention" | "person";
  label: string;
  person?: Person;
  parentId: string | null;
  childIds: string[];
  /** Number of people anywhere below this node. */
  total: number;
};

export type IssueKind =
  | "departed-manager"
  | "leaving-manager"
  | "loop"
  | "unknown-manager"
  | "archived-manager"
  | "unknown-status"
  | "status-not-updated"
  | "start-overdue"
  | "no-manager"
  | "no-department"
  | "no-title";

export type Issue = { kind: IssueKind; personIds: string[] };

export type OrgModel = {
  rootId: string;
  nodes: Record<string, OrgNode>;
  issues: Issue[];
  departments: string[];
  /** Everyone on the chart. The counts below are the part of it that is not known to be working now. */
  headcount: number;
  joining: number;
  left: number;
  unknown: number;
};
