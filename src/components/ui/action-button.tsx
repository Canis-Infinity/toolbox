"use client";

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
  const [pending, setPending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const active = busy || pending;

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
          setPending(true);
          // Keep fast actions visible without delaying clipboard or download access.
          const start = performance.now();
          try {
            await onClick(event);
          } finally {
            const remaining = MIN_FEEDBACK_MS - (performance.now() - start);
            if (remaining > 0)
              timer.current = setTimeout(() => setPending(false), remaining);
            else setPending(false);
          }
        })
      }
    >
      {active && <Spinner aria-hidden="true" />}
      {children}
    </Button>
  );
}
