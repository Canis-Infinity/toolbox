"use client";
import { useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

export function SortablePdfGrid({
  ids,
  list,
  disabled,
  onMove,
  children,
}: {
  ids: string[];
  list: boolean;
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const [active, setActive] = useState<string | null>(null);
  const t = useTranslations("files");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: "auto",
    })
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setActive(String(active.id))}
      onDragCancel={() => setActive(null)}
      onDragEnd={({ active, over }) => {
        if (!disabled && over && active.id !== over.id)
          onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
        setActive(null);
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div
          className={
            list
              ? "grid min-w-0 gap-3"
              : "grid min-w-0 grid-cols-[repeat(auto-fill,minmax(180px,220px))] gap-4"
          }
        >
          {children}
        </div>
      </SortableContext>
      <DragOverlay>
        {active ? (
          <div className="flex h-24 items-center justify-center gap-2 rounded-xl border-2 border-primary bg-background/95 p-4 shadow-xl">
            <GripVertical />
            {t("movingPage", { page: ids.indexOf(active) + 1 })}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
export function SortablePdfCard({
  id,
  index,
  disabled,
  list,
  selected,
  children,
}: {
  id: string;
  index: number;
  disabled: boolean;
  list: boolean;
  selected: boolean;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });
  const t = useTranslations("files");
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
      }}
      data-testid="pdf-page-card"
      className={`relative grid min-w-0 content-start gap-3 rounded-xl border bg-card p-3 ${
        selected ? "ring-2 ring-primary" : ""
      } ${
        list
          ? "sm:grid-cols-[160px_minmax(0,1fr)]"
          : "grid-cols-[minmax(0,1fr)]"
      }`}
    >
      <Button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        disabled={disabled}
        variant="secondary"
        size="icon-sm"
        className="absolute left-4 top-4 z-10 touch-none cursor-grab active:cursor-grabbing"
        aria-label={t("dragPage", { page: index + 1 })}
      >
        <GripVertical />
      </Button>
      {children}
    </div>
  );
}
