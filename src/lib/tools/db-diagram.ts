import { Parser } from "@dbml/core";
import { nodeHeight, type Diagram, type DiagramNode } from "./diagram";

export const DB_EXAMPLE = `Table users {
  id integer [pk]
  name varchar(100) [not null]
  email varchar(255) [unique]
}

Table orders {
  id integer [pk]
  user_id integer [not null, ref: > users.id]
  status varchar(30)
  created_at timestamp
}

Table products {
  id integer [pk]
  name varchar(200)
  price decimal(10,2)
}

Table order_items {
  order_id integer [ref: > orders.id]
  product_id integer [ref: > products.id]
  quantity integer [not null]
  indexes {
    (order_id, product_id) [pk]
  }
}`;

export function dbDiagram(input: string): Diagram {
  if (input.length > 200_000)
    throw new Error("DBML exceeds the 200 KB diagram limit.");
  const database = new Parser().parse(input, "dbml").export();
  const nodes: DiagramNode[] = [];
  const graph: Diagram = { nodes, edges: [] };
  const aliases = new Map<string, string>();
  const tableId = (schema: string | undefined, table: string) =>
    JSON.stringify([schema || "public", table]);
  const columnY = [30, 30, 30];
  for (const schema of database.schemas) {
    for (const table of schema.tables) {
      if (nodes.length >= 150 || table.fields.length > 200)
        throw new Error("Diagram limit: 150 tables / 200 columns per table.");
      const primaryColumns = new Set(
        table.indexes
          .filter((index) => index.pk)
          .flatMap((index) => index.columns.map((column) => column.value)),
      );
      const col = nodes.length % 3;
      const node: DiagramNode = {
        id: tableId(schema.name, table.name),
        title:
          schema.name === "public"
            ? table.name
            : `${schema.name}.${table.name}`,
        x: 30 + col * 430,
        y: columnY[col],
        rows: table.fields.map((field) => ({
          key: field.name,
          value: `${field.type.type_name}${
            field.pk || primaryColumns.has(field.name) ? " · PK" : ""
          }${field.not_null ? " · NN" : ""}${field.unique ? " · UQ" : ""}`,
        })),
      };
      columnY[col] += nodeHeight(node) + 100;
      nodes.push(node);
      if (table.alias) aliases.set(table.alias, node.id);
    }
  }
  if (!nodes.length)
    throw new Error("Add a Table definition to generate a diagram.");
  for (const schema of database.schemas) {
    for (const ref of schema.refs) {
      const [from, to] = ref.endpoints;
      const source = nodes.find(
        (node) =>
          node.id ===
          (aliases.get(from.tableName) ||
            tableId(from.schemaName, from.tableName)),
      );
      const target = nodes.find(
        (node) =>
          node.id ===
          (aliases.get(to.tableName) || tableId(to.schemaName, to.tableName)),
      );
      if (!source || !target)
        throw new Error("Unresolved relationship endpoint.");
      from.fieldNames.forEach((name, index) => {
        const sourceRow = source.rows.findIndex((row) => row.key === name);
        const targetRow = target.rows.findIndex(
          (row) => row.key === to.fieldNames[index],
        );
        if (sourceRow < 0 || targetRow < 0)
          throw new Error("Unresolved relationship column.");
        if (from.relation === "*") source.rows[sourceRow].value += " · FK";
        if (to.relation === "*") target.rows[targetRow].value += " · FK";
        graph.edges.push({
          id: `ref-${graph.edges.length}`,
          source: source.id,
          target: target.id,
          sourceRow,
          targetRow,
          label: `${from.relation} : ${to.relation}`,
        });
      });
    }
  }
  return graph;
}
