"use client";

import { useActionScope } from "@/components/ui/action-scope";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button } from "./button";
import { Spinner } from "./spinner";
import { cn } from "@/lib/utils";

const MIN_FEEDBACK_MS = 350;

export function ActionButton({
  busy = false,
  onClick,
  disabled,
  children,
  className,
  ...props
}: ComponentProps<typeof Button> & { busy?: boolean }) {
  const { getSignal } = useActionScope();
  const [pending, setPending] = useState<AbortSignal | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!pending) return;
    const reset = () => setPending(null);
    if (pending.aborted) reset();
    else pending.addEventListener("abort", reset);
    return () => {
      pending.removeEventListener("abort", reset);
      clearTimeout(timer.current);
    };
  }, [pending]);
  const active = busy || pending !== null;

  return (
    <Button
      {...props}
      disabled={disabled || active}
      aria-busy={active}
      className={cn(
        className,
        active && "[&>svg:not([data-slot=spinner])]:hidden",
      )}
      onClick={
        onClick &&
        (async (event) => {
          if (active) return;
          const signal = getSignal();
          setPending(signal);
          // Keep fast actions visible without delaying clipboard or download access.
          const start = performance.now();
          try {
            await onClick(event);
          } finally {
            const remaining = MIN_FEEDBACK_MS - (performance.now() - start);
            if (!signal.aborted) {
              if (remaining > 0)
                timer.current = setTimeout(() => setPending(null), remaining);
              else setPending(null);
            }
          }
        })
      }
    >
      {active && <Spinner aria-hidden="true" />}
      {children}
    </Button>
  );
}
