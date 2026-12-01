"use client";

import { useEffect, useState, type ComponentType } from "react";

const CODE = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

const CRABS = 9;
/** Long enough for the last crab in the line to clear the far edge. */
const CONGA_MS = 11_500;

type Crab = ComponentType<{ className?: string }>;

/**
 * ↑ ↑ ↓ ↓ ← → ← → B A sends a conga line of crabs across the bottom of the
 * page. No reason. The sprite is only fetched if someone actually does it.
 */
export function KonamiCrabs() {
  const [PixelCrab, setPixelCrab] = useState<Crab | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let progress = 0;
    function onKey(e: KeyboardEvent) {
      // Never while typing: the arrows and letters belong to the field.
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      progress = key === CODE[progress] ? progress + 1 : key === CODE[0] ? 1 : 0;
      if (progress < CODE.length) return;
      progress = 0;

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      import("@/components/profile/carcinization/PixelCrab").then((m) => {
        setPixelCrab(() => m.PixelCrab);
        setRun((n) => n + 1);
      });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (run === 0) return;
    const done = setTimeout(() => setRun(0), CONGA_MS);
    return () => clearTimeout(done);
  }, [run]);

  if (!PixelCrab || run === 0) return null;

  return (
    <div
      key={run}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[80] h-16 overflow-hidden"
    >
      {Array.from({ length: CRABS }, (_, i) => (
        <span
          key={i}
          className="conga-crab"
          style={{ "--i": i } as React.CSSProperties}
        >
          <PixelCrab />
        </span>
      ))}
    </div>
  );
}
