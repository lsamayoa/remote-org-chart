import type { OrgModel, OrgNode } from "./types";

export const CARD = { width: 236, height: 104 };
const GAP = { x: 36, y: 24, level: 76 };

/** Special filter value for people without a department. */
export const NO_DEPARTMENT = "__none__";

export type VisibleNode = { id: string; children: VisibleNode[] };
export type Placed = { id: string; x: number; y: number; stacked: boolean; parentId: string | null };

/**
 * Picks the part of the tree to draw. Without a filter this follows the expanded branches.
 * With a department filter it shows only that department. People whose manager works elsewhere
 * go directly under the top card, because a line to a more distant manager would be wrong.
 */
export function visibleTree(model: OrgModel, expanded: ReadonlySet<string>, department: string | null): VisibleNode {
  if (!department) {
    const visit = (id: string): VisibleNode => ({ id, children: expanded.has(id) ? model.nodes[id].childIds.map(visit) : [] });
    return visit(model.rootId);
  }
  /** The nearest people below this node who are in the department, each with their own team. */
  const membersBelow = (id: string): VisibleNode[] =>
    model.nodes[id].childIds.flatMap((child) => (inDepartment(model.nodes[child], department) ? [member(child)] : membersBelow(child)));
  const elsewhere: VisibleNode[] = [];
  const member = (id: string): VisibleNode => {
    const children: VisibleNode[] = [];
    for (const child of model.nodes[id].childIds) {
      if (inDepartment(model.nodes[child], department)) children.push(member(child));
      else elsewhere.push(...membersBelow(child));
    }
    return { id, children };
  };
  const top = membersBelow(model.rootId);
  return { id: model.rootId, children: [...top, ...elsewhere] };
}

const inDepartment = ({ person }: OrgNode, department: string) => !!person && (person.department ?? NO_DEPARTMENT) === department;

type Block = { width: number; place: (x: number, y: number) => void };

/**
 * Top-down tree layout. People with nobody shown below them are stacked in a compact grid
 * beside the open branches. A plain tidy tree would put a team of 27 on one very wide row.
 */
export function layoutTree(root: VisibleNode): Placed[] {
  const placed: Placed[] = [];

  const measure = (node: VisibleNode, parentId: string | null): Block => {
    const open = node.children.filter((c) => c.children.length > 0);
    const leaves = node.children.filter((c) => c.children.length === 0);
    const blocks = open.map((child) => measure(child, node.id));
    if (leaves.length) blocks.push(grid(leaves, node.id));

    const inner = blocks.reduce((sum, b) => sum + b.width, 0) + GAP.x * Math.max(0, blocks.length - 1);
    const width = Math.max(CARD.width, inner);

    return {
      width,
      place: (x, y) => {
        placed.push({ id: node.id, x: x + (width - CARD.width) / 2, y, stacked: false, parentId });
        let left = x + (width - inner) / 2;
        for (const block of blocks) {
          block.place(left, y + CARD.height + GAP.level);
          left += block.width + GAP.x;
        }
      },
    };
  };

  const grid = (leaves: VisibleNode[], parentId: string): Block => {
    const rows = Math.ceil(Math.sqrt(leaves.length * 1.6));
    const columns = Math.ceil(leaves.length / rows);
    return {
      width: columns * CARD.width + (columns - 1) * GAP.x,
      place: (x, y) =>
        leaves.forEach((leaf, i) =>
          placed.push({
            id: leaf.id,
            x: x + Math.floor(i / rows) * (CARD.width + GAP.x),
            y: y + (i % rows) * (CARD.height + GAP.y),
            // A lone card sits directly below its manager, so it needs no side connector.
            stacked: leaves.length > 1,
            parentId,
          }),
        ),
    };
  };

  measure(root, null).place(0, 0);
  return placed;
}
