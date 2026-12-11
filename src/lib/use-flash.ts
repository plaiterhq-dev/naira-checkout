"use client";

import { useEffect, useRef, useState } from "react";

/** A short-lived flag, like "Copied", that turns itself off after a moment. */
export function useFlash<T extends string | boolean>(off: T, ms = 1600) {
  const [value, setValue] = useState<T>(off);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const flash = (v: T) => {
    setValue(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setValue(off), ms);
  };
  return [value, flash] as const;
}
