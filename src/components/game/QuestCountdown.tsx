"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { msUntilWeekEnds } from "@/lib/quests";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Milliseconds until the next UTC midnight: when today stops counting. */
function msUntilUtcMidnight(now: number): number {
  return DAY - (now % DAY);
}

function useNow(): number | null {
  // Null until mounted: the server's clock and the reader's never agree to
  // the minute, and a countdown that hydrates wrong is worse than a blank.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function useDuration() {
  const t = useTranslations("quests");
  return (ms: number) => {
    const days = Math.floor(ms / DAY);
    const hours = Math.floor((ms % DAY) / HOUR);
    const minutes = Math.floor((ms % HOUR) / MINUTE);
    if (days > 0) return t("durationDays", { days, hours });
    if (hours > 0) return t("durationHours", { hours, minutes });
    return t("durationMinutes", { minutes: Math.max(1, minutes) });
  };
}

/** "new menu in 3d 4h": time left on this week's orders. */
export function QuestCountdown({ className = "" }: { className?: string }) {
  const t = useTranslations("quests");
  const now = useNow();
  const duration = useDuration();
  if (now === null) return <span className={className}>&nbsp;</span>;
  return (
    <span className={className} suppressHydrationWarning>
      {t("resetsIn", { time: duration(msUntilWeekEnds(now)) })}
    </span>
  );
}

/** Time left today (UTC) to keep a streak going. Just the duration. */
export function DayCountdown({ className = "" }: { className?: string }) {
  const now = useNow();
  const duration = useDuration();
  if (now === null) return <span className={className}>&hellip;</span>;
  return (
    <span className={`tabular-nums ${className}`} suppressHydrationWarning>
      {duration(msUntilUtcMidnight(now))}
    </span>
  );
}
