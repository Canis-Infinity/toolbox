export type DiagramRow = {
  key: string;
  value: string;
  child?: string;
  color?: string;
};
export type DiagramNode = {
  id: string;
  title: string;
  rows: DiagramRow[];
  x: number;
  y: number;
};
export type DiagramEdge = {
  id: string;
  source: string;
  target: string;
  sourceRow: number;
  targetRow?: number;
  label: string;
};
export type Diagram = { nodes: DiagramNode[]; edges: DiagramEdge[] };
export const NODE_WIDTH = 290;
export const ROW_HEIGHT = 32;
export const nodeHeight = (node: DiagramNode) =>
  40 + Math.max(1, node.rows.length) * ROW_HEIGHT;

export function jsonDiagram(
  input: string,
  collapsed: Set<string> = new Set(),
): Diagram {
  if (input.length > 1_000_000)
    throw new Error("JSON exceeds the 1 MB diagram limit.");
  const root: unknown = JSON.parse(input);
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  let nextY = 30;
  let rows = 0;
  function visit(
    value: unknown,
    id: string,
    title: string,
    depth: number,
  ): DiagramNode {
    if (nodes.length >= 300 || depth > 40)
      throw new Error(
        "Diagram limit: 300 nodes / 40 levels. Reduce the input.",
      );
    const entries: [string, unknown][] =
      value !== null && typeof value === "object"
        ? Object.entries(value)
        : [["value", value]];
    rows += entries.length;
    if (rows > 3000)
      throw new Error("Diagram limit: 3,000 fields. Reduce the input.");
    const node: DiagramNode = {
      id,
      title,
      rows: [],
      x: 30 + depth * 400,
      y: nextY,
    };
    nodes.push(node);
    for (const [key, item] of entries) {
      const child = `${id}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
      const nested = item !== null && typeof item === "object";
      const row = node.rows.length;
      node.rows.push({
        key,
        value: nested
          ? Array.isArray(item)
            ? `[${item.length} items]`
            : `{${Object.keys(item).length} keys}`
          : JSON.stringify(item),
        child: nested ? child : undefined,
        color:
          typeof item === "string" &&
          /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(item)
            ? item
            : undefined,
      });
      if (nested && !collapsed.has(child)) {
        visit(item, child, Array.isArray(value) ? `[${key}]` : key, depth + 1);
        edges.push({
          id: child,
          source: id,
          target: child,
          sourceRow: row,
          label: key,
        });
      }
    }
    nextY = Math.max(nextY, node.y + nodeHeight(node) + 36);
    return node;
  }
  visit(root, "$", Array.isArray(root) ? "Array" : "JSON", 0);
  return { nodes, edges };
}
