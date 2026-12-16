import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { jsonDiagram } from "@/lib/tools/diagram";
import { DB_EXAMPLE } from "@/lib/tools/db-example";
import { dbDiagram } from "@/lib/tools/db-diagram";

describe("JSON diagrams", () => {
  it("preserves nested objects, arrays, primitives, empty values and escaped paths", () => {
    const graph = jsonDiagram(
      '{"a/b":{"~x":[null,false,42]},"empty":{},"color":"#FF0000"}',
    );
    expect(graph.nodes.map((node) => node.id)).toEqual([
      "$",
      "$/a~1b",
      "$/a~1b/~0x",
      "$/empty",
    ]);
    expect(graph.nodes[2].rows.map((row) => row.value)).toEqual([
      "null",
      "false",
      "42",
    ]);
    expect(graph.nodes[0].rows[2].color).toBe("#FF0000");
    expect(graph.edges).toHaveLength(3);
    expect(jsonDiagram("null").nodes[0].rows[0].value).toBe("null");
  });
  it("collapses only the selected branch and rejects invalid / oversized input", () => {
    const graph = jsonDiagram('{"a":{"b":1},"c":{"d":2}}', new Set(["$/a"]));
    expect(graph.nodes.map((node) => node.id)).toEqual(["$", "$/c"]);
    expect(() => jsonDiagram("{broken}")).toThrow();
    expect(() =>
      jsonDiagram(
        JSON.stringify(
          Object.fromEntries(
            Array.from({ length: 3001 }, (_, index) => [index, 1]),
          ),
        ),
      ),
    ).toThrow(/limit/);
  });
});

describe("DBML diagrams", () => {
  it("preserves optional many-side refs alongside Records", () => {
    const graph = dbDiagram(readFileSync("tests/forum.dbml", "utf8"));
    expect(graph.nodes.map((node) => node.title)).toEqual([
      "follows",
      "users",
      "posts",
    ]);
    expect(graph.edges.map((edge) => edge.label)).toEqual([
      "0..* : 1",
      "1 : 0..*",
      "1 : 0..*",
    ]);
    expect(
      graph.nodes.flatMap((node) =>
        node.rows
          .filter((row) => row.value.includes("FK"))
          .map((row) => row.key),
      ),
    ).toEqual(["following_user_id", "followed_user_id", "user_id"]);
  });
  it("renders tables, inline refs and composite primary keys", () => {
    const graph = dbDiagram(DB_EXAMPLE);
    expect(graph.nodes).toHaveLength(4);
    expect(graph.edges).toHaveLength(3);
    const items = graph.nodes.find((node) => node.title === "order_items")!;
    expect(items.rows[0].value).toContain("PK");
    expect(items.rows[1].value).toContain("FK");
  });
  it("resolves schemas, composite refs, aliases and self references", () => {
    const graph = dbDiagram(
      "Table crm.users as U {\n id int [pk]\n parent_id int [ref: > U.id]\n tenant int\n}\nTable crm.orders {\n user_id int\n tenant int\n}\nRef: crm.orders.(user_id, tenant) > crm.users.(id, tenant)",
    );
    expect(graph.edges).toHaveLength(3);
    expect(graph.edges.some((edge) => edge.source === edge.target)).toBe(true);
    expect(
      graph.edges.every((edge) =>
        graph.nodes.some((node) => node.id === edge.source),
      ),
    ).toBe(true);
  });
  it("rejects malformed input and missing referenced fields", () => {
    expect(() => dbDiagram("Table broken {")).toThrow();
    expect(() =>
      dbDiagram("Table users {\n id int\n}\nRef: users.id > users.missing"),
    ).toThrow();
  });
});
