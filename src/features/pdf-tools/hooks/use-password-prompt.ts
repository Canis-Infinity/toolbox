"use client";
import { useCallback, useEffect, useRef, useState } from "react";
export function usePasswordPrompt() {
  const [prompt, setPrompt] = useState<{
    filename: string;
    incorrect: boolean;
  } | null>(null);
  const pending = useRef<{
    resolve: (password: string) => void;
    reject: (reason: Error) => void;
  } | null>(null);
  const cancel = useCallback(() => {
    pending.current?.reject(new Error("Password entry cancelled."));
    pending.current = null;
    setPrompt(null);
  }, []);
  useEffect(
    () => () => {
      pending.current?.reject(new Error("Cancelled."));
    },
    []
  );
  const askPassword = useCallback(
    (filename: string, incorrect: boolean) =>
      new Promise<string>((resolve, reject) => {
        pending.current?.reject(new Error("Replaced password request."));
        pending.current = { resolve, reject };
        setPrompt({ filename, incorrect });
      }),
    []
  );
  const submit = (password: string) => {
    pending.current?.resolve(password);
    pending.current = null;
    setPrompt(null);
  };
  return { prompt, askPassword, submit, cancel };
}
