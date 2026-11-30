"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CLEAN_PLATE_XP, type WeekQuests } from "@/lib/quests";

// ─── Seen state ──────────────────────────────────────────────────────────────
// Which of this week's orders the owner has already been congratulated for.
// Per browser, like the badge and streak celebrations: nothing is stored
// server-side, so a second device celebrates once more. That's fine.

const STORAGE_KEY_PREFIX = "clawdboard-seen-orders-";
const CLEAN_PLATE = "clean-plate";
const TOAST_MS = 4200;

interface Seen {
  weekStart: string;
  ids: string[];
}

function readSeen(username: string, weekStart: string): Set<string> {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${username}`);
    if (!raw) return new Set();
    const seen = JSON.parse(raw) as Seen;
    // A new week starts with a clean rail.
    return seen.weekStart === weekStart ? new Set(seen.ids) : new Set();
  } catch {
    return new Set();
  }
}

function writeSeen(username: string, weekStart: string, ids: Set<string>) {
  try {
    const seen: Seen = { weekStart, ids: [...ids] };
    localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${username}`,
      JSON.stringify(seen)
    );
  } catch {
    // Private mode or a full disk: the toast simply shows again next time.
  }
}

/** True while a full-screen takeover (Carcinization, Eternal) owns the page. */
function takeoverRunning(): boolean {
  const { carc, eternal } = document.documentElement.dataset;
  return carc !== undefined || eternal !== undefined;
}

interface Toast {
  id: string;
  title: string;
  xp: number;
  cleanPlate: boolean;
}

interface QuestToasterProps {
  username: string;
  week: WeekQuests | null;
}

/**
 * "Order up!" for each order finished since the owner last looked. A toast,
 * not a modal: it should feel like a bell from the pass, not a pop-up to
 * dismiss. Mounted for the owner only.
 */
export function QuestToaster({ username, week }: QuestToasterProps) {
  const t = useTranslations("quests");
  const [queue, setQueue] = useState<Toast[]>([]);
  const [leaving, setLeaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Stable inputs for the effect: the week's identity and what is done in it.
  const weekStart = week?.weekStart ?? "";
  const doneKey = week
    ? week.quests.filter((q) => q.done).map((q) => q.id).join(",")
    : "";

  useEffect(() => {
    if (!week) return;
    const seen = readSeen(username, week.weekStart);
    const fresh: Toast[] = week.quests
      .filter((q) => q.done && !seen.has(q.id))
      .map((q) => ({
        id: q.id,
        title: t(`items.${q.id}.title`),
        xp: q.xp,
        cleanPlate: false,
      }));
    if (week.cleared && !seen.has(CLEAN_PLATE)) {
      fresh.push({
        id: CLEAN_PLATE,
        title: t("toastCleanPlate"),
        xp: CLEAN_PLATE_XP,
        cleanPlate: true,
      });
    }
    if (fresh.length === 0) return;

    // Let a takeover finish before ringing the bell.
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      if (takeoverRunning()) {
        timer = setTimeout(start, 1000);
        return;
      }
      for (const toast of fresh) seen.add(toast.id);
      writeSeen(username, week.weekStart, seen);
      setQueue(fresh);
    };
    timer = setTimeout(start, 900);
    return () => clearTimeout(timer);
    // `week` and `t` change identity every render; the keys carry what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, weekStart, doneKey]);

  const current = queue[0];

  // Each toast holds, fades, then hands over to the next.
  useEffect(() => {
    if (!current) return;
    setLeaving(false);
    const leave = setTimeout(() => setLeaving(true), TOAST_MS);
    const next = setTimeout(() => setQueue((q) => q.slice(1)), TOAST_MS + 260);
    return () => {
      clearTimeout(leave);
      clearTimeout(next);
    };
  }, [current]);

  // A small burst from the toast. Bigger for a clean plate.
  useEffect(() => {
    if (!current || !canvasRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    (async () => {
      try {
        const mod = await import("canvas-confetti");
        const create = mod.default?.create ?? mod.create;
        if (cancelled || !create || !canvasRef.current) return;
        const fire = create(canvasRef.current, { resize: true });
        fire({
          particleCount: current.cleanPlate ? 110 : 45,
          spread: current.cleanPlate ? 100 : 65,
          startVelocity: current.cleanPlate ? 42 : 30,
          origin: { x: 0.5, y: 0.92 },
          colors: current.cleanPlate
            ? ["#34d399", "#F9A615", "#FFC65C", "#fafafa"]
            : ["#F9A615", "#FFC65C", "#FF6B35", "#fafafa"],
          disableForReducedMotion: true,
        });
      } catch {
        // No confetti is not worth an error.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current]);

  if (!current) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[70]"
      data-celebration="orders"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-x-0 bottom-6 flex justify-center px-4">
        <div
          role="status"
          aria-live="polite"
          key={current.id}
          className={`pointer-events-auto flex items-center gap-3 rounded-xl border bg-surface-raised/95 py-3 pl-3.5 pr-5 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] backdrop-blur ${
            current.cleanPlate
              ? "border-success/40 shadow-success/10"
              : "border-accent/40"
          }`}
          style={{
            animation: leaving
              ? "toast-out 0.25s ease-in forwards"
              : "toast-in 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.2) both",
          }}
        >
          <span
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg ${
              current.cleanPlate
                ? "bg-success/15 text-success"
                : "bg-accent/15 text-accent"
            }`}
          >
            {current.cleanPlate ? "✦" : "🔔"}
          </span>
          <div className="min-w-0">
            <p
              className={`eyebrow ${current.cleanPlate ? "!text-success" : "!text-accent"}`}
            >
              {current.cleanPlate ? t("toastCleanPlateEyebrow") : t("toastEyebrow")}
            </p>
            <p className="truncate font-display text-sm font-bold text-foreground">
              {current.title}
            </p>
          </div>
          <span
            className={`ml-2 shrink-0 font-mono text-sm font-bold tabular-nums ${
              current.cleanPlate ? "text-success" : "text-accent"
            }`}
          >
            {t("xpReward", { xp: current.xp })}
          </span>
          {queue.length > 1 && (
            <span className="shrink-0 font-mono text-[10px] text-dim">
              +{queue.length - 1}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
