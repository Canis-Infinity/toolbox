"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";

type ActionScope = {
  getSignal: () => AbortSignal;
  cancel: () => void;
};

const Scope = createContext<ActionScope | null>(null);

export function ActionScopeProvider({ children }: { children: ReactNode }) {
  const current = useRef<AbortController | null>(null);
  const getSignal = () => {
    current.current ??= new AbortController();
    return current.current.signal;
  };
  const cancel = () => {
    current.current?.abort();
    current.current = null;
  };
  useEffect(() => cancel, []);

  return (
    <Scope.Provider value={{ getSignal, cancel }}>{children}</Scope.Provider>
  );
}

export function useActionScope() {
  const scope = useContext(Scope);
  if (!scope) throw new Error("Missing ActionScopeProvider");
  return scope;
}
