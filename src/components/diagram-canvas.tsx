"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  NODE_WIDTH,
  ROW_HEIGHT,
  nodeHeight,
  type Diagram,
} from "@/lib/tools/diagram";

export function DiagramCanvas({
  graph,
  collapsed,
  onToggle,
}: {
  graph: Diagram;
  collapsed?: Set<string>;
  onToggle?: (id: string) => void;
}) {
  const t = useTranslations("diagram");
  const svg = useRef<SVGSVGElement>(null);
  const [positions, setPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const drag = useRef<{
    id?: string;
    x: number;
    y: number;
    startX: number;
    startY: number;
  } | null>(null);
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const box = element.getBoundingClientRect();
      const width =
        Math.max(...graph.nodes.map((node) => node.x + NODE_WIDTH), 350) + 30;
      const height =
        Math.max(...graph.nodes.map((node) => node.y + nodeHeight(node)), 150) +
        30;
      const scale = Math.min(
        1,
        (box.width - 30) / width,
        (box.height - 30) / height,
      );
      if (scale > 0)
        setView({
          x: (box.width - width * scale) / 2,
          y: (box.height - height * scale) / 2,
          scale,
        });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [graph]);
  const nodes = graph.nodes.map((node) => ({ ...node, ...positions[node.id] }));
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const fit = () => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || !nodes.length) return;
    const minX = Math.min(...nodes.map((node) => node.x));
    const minY = Math.min(...nodes.map((node) => node.y));
    const width = Math.max(...nodes.map((node) => node.x + NODE_WIDTH)) - minX;
    const height =
      Math.max(...nodes.map((node) => node.y + nodeHeight(node))) - minY;
    const scale = Math.min(
      1.5,
      (box.width - 50) / width,
      (box.height - 50) / height,
    );
    setView({
      scale,
      x: (box.width - width * scale) / 2 - minX * scale,
      y: (box.height - height * scale) / 2 - minY * scale,
    });
  };
  const zoom = (factor: number) =>
    setView((old) => {
      const scale = Math.max(0.05, Math.min(3, old.scale * factor));
      const box = svg.current?.getBoundingClientRect();
      const x = (box?.width ?? 600) / 2,
        y = (box?.height ?? 600) / 2;
      return {
        scale,
        x: x - ((x - old.x) * scale) / old.scale,
        y: y - ((y - old.y) * scale) / old.scale,
      };
    });
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border bg-muted/20">
      <div className="flex flex-wrap items-center gap-2 border-b bg-background p-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => zoom(1 / 1.2)}
          aria-label={t("zoomOut")}
        >
          −
        </Button>
        <span className="w-12 text-center text-xs tabular-nums">
          {Math.round(view.scale * 100)}%
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => zoom(1.2)}
          aria-label={t("zoomIn")}
        >
          +
        </Button>
        <Button variant="outline" size="sm" onClick={fit}>
          {t("fit")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setPositions({});
            setView({ x: 0, y: 0, scale: 1 });
          }}
        >
          {t("layout")}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t("counts", { nodes: nodes.length, edges: graph.edges.length })}
        </span>
      </div>
      <svg
        ref={svg}
        aria-label={t("canvas")}
        className="h-[620px] w-full touch-none select-none"
        style={{
          backgroundImage:
            "radial-gradient(var(--border) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as Element).closest("button"))
            return;
          const id = (event.target as Element)
            .closest("[data-node-id]")
            ?.getAttribute("data-node-id");
          const node = id ? nodeMap.get(id) : undefined;
          drag.current = {
            id: id ?? undefined,
            x: event.clientX,
            y: event.clientY,
            startX: node?.x ?? view.x,
            startY: node?.y ?? view.y,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (!current) return;
          const dx = event.clientX - current.x,
            dy = event.clientY - current.y;
          if (current.id)
            setPositions((old) => ({
              ...old,
              [current.id!]: {
                x: current.startX + dx / view.scale,
                y: current.startY + dy / view.scale,
              },
            }));
          else
            setView((old) => ({
              ...old,
              x: current.startX + dx,
              y: current.startY + dy,
            }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
          {graph.edges.map((edge) => {
            const source = nodeMap.get(edge.source),
              target = nodeMap.get(edge.target);
            if (!source || !target) return null;
            const sameColumn = Math.abs(source.x - target.x) < NODE_WIDTH;
            const forward = target.x > source.x;
            const sourceSide = sameColumn || forward ? 1 : -1;
            const targetSide = sameColumn || !forward ? 1 : -1;
            const x1 = source.x + (sourceSide === 1 ? NODE_WIDTH : 0),
              y1 = source.y + 40 + (edge.sourceRow + 0.5) * ROW_HEIGHT;
            const x2 = target.x + (targetSide === 1 ? NODE_WIDTH : 0),
              y2 = target.y + 40 + ((edge.targetRow ?? 0) + 0.5) * ROW_HEIGHT;
            const bend = sameColumn ? 75 : Math.max(40, Math.abs(x2 - x1) / 2);
            return (
              <g
                key={edge.id}
                className="text-muted-foreground"
                data-testid="diagram-edge"
              >
                <path
                  d={`M ${x1} ${y1} C ${x1 + sourceSide * bend} ${y1}, ${
                    x2 + targetSide * bend
                  } ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <circle cx={x2} cy={y2} r="3" fill="currentColor" />
                <text
                  x={sameColumn ? Math.max(x1, x2) + 15 : (x1 + x2) / 2}
                  y={(y1 + y2) / 2 - 7}
                  fill="currentColor"
                  fontSize="11"
                  textAnchor={sameColumn ? "start" : "middle"}
                >
                  {edge.label}
                </text>
              </g>
            );
          })}
          {nodes.map((node) => (
            <foreignObject
              key={node.id}
              x={node.x}
              y={node.y}
              width={NODE_WIDTH}
              height={nodeHeight(node) + 4}
            >
              <div
                data-node-id={node.id}
                className="overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm"
              >
                <div
                  className="h-10 cursor-grab truncate border-b bg-muted px-3 py-2 font-mono text-sm font-semibold"
                  title={node.title}
                >
                  {node.title}
                </div>
                {node.rows.length ? (
                  node.rows.map((row, index) => (
                    <div
                      key={index}
                      className="flex h-8 items-center gap-2 border-b px-2 font-mono text-xs last:border-0"
                      title={`${row.key}: ${row.value}`}
                    >
                      {row.child && onToggle ? (
                        <button
                          type="button"
                          className="h-6 w-6 shrink-0 rounded border hover:bg-muted"
                          aria-label={`${
                            collapsed?.has(row.child)
                              ? t("expand")
                              : t("collapse")
                          } ${row.key}`}
                          aria-expanded={!collapsed?.has(row.child)}
                          onClick={() => onToggle(row.child!)}
                        >
                          {collapsed?.has(row.child) ? "+" : "−"}
                        </button>
                      ) : null}
                      <span className="max-w-[135px] truncate text-sky-600 dark:text-sky-400">
                        {row.key}
                      </span>
                      {row.color ? (
                        <span
                          className="size-3 shrink-0 rounded-sm border"
                          style={{ backgroundColor: row.color }}
                        />
                      ) : null}
                      <span className="min-w-0 flex-1 truncate">
                        {row.value}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="h-8 px-3 py-2 text-xs text-muted-foreground">
                    {t("emptyNode")}
                  </div>
                )}
              </div>
            </foreignObject>
          ))}
        </g>
      </svg>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        {t("hint")}
      </p>
    </div>
  );
}
