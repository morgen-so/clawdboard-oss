import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { LeaderboardRow } from "@/lib/db/leaderboard";
import type { WeekQuests } from "@/lib/quests";
import { formatCostNumber } from "@/lib/format";

interface TickerProps {
  rows: LeaderboardRow[];
  totalCount: number;
  /** This week's menu. Same for everyone, so it's safe on a public page. */
  week: WeekQuests | null;
}

interface Item {
  key: string;
  icon: string;
  label: string;
  value: string;
  username?: string | null;
}

/**
 * A tape of what's happening on the board right now: who is on the longest
 * streak, who climbed the most, who just showed up, and what the kitchen is
 * asking for this week. Built from rows the page already has.
 */
export function Ticker({ rows, totalCount, week }: TickerProps) {
  const t = useTranslations("ticker");
  const tQuests = useTranslations("quests");
  const locale = useLocale();

  const named = rows.filter((r) => r.githubUsername);
  const items: Item[] = [];

  const hottest = named.reduce<LeaderboardRow | null>(
    (best, r) => (r.currentStreak > (best?.currentStreak ?? 1) ? r : best),
    null
  );
  if (hottest) {
    items.push({
      key: "streak",
      icon: "🔥",
      label: t("longestStreak"),
      value: t("days", { count: hottest.currentStreak }),
      username: hottest.githubUsername,
    });
  }

  const climber = named.reduce<LeaderboardRow | null>(
    (best, r) => ((r.rankDelta ?? 0) > (best?.rankDelta ?? 0) ? r : best),
    null
  );
  if (climber?.rankDelta) {
    items.push({
      key: "climber",
      icon: "▲",
      label: t("biggestClimb"),
      value: t("places", { count: climber.rankDelta }),
      username: climber.githubUsername,
    });
  }

  if (rows.length >= 2 && rows[0].rank === 1 && rows[1].rank === 2) {
    const gap = Number(rows[0].totalCost) - Number(rows[1].totalCost);
    if (gap > 0) {
      items.push({
        key: "gap",
        icon: "⚔",
        label: t("leadGap"),
        value: `$${formatCostNumber(gap, locale)}`,
      });
    }
  }

  const rookie = named.find((r) => r.isNew);
  if (rookie) {
    items.push({
      key: "rookie",
      icon: "✦",
      label: t("newcomer"),
      value: "",
      username: rookie.githubUsername,
    });
  }

  if (week) {
    items.push({
      key: "menu",
      icon: "🔔",
      label: t("menu"),
      value: week.quests.map((q) => tQuests(`items.${q.id}.title`)).join(" · "),
    });
  }

  if (totalCount > 0) {
    items.push({
      key: "count",
      icon: "●",
      label: t("onTheBoard"),
      value: totalCount.toLocaleString(locale),
    });
  }

  if (items.length < 3) return null;

  const tape = (hidden: boolean) => (
    <ul
      className="flex shrink-0 items-center"
      aria-hidden={hidden ? "true" : undefined}
    >
      {items.map((item) => (
        <li
          key={item.key}
          className="flex items-center gap-2 whitespace-nowrap px-5 font-mono text-[11px]"
        >
          <span aria-hidden="true" className="text-accent">
            {item.icon}
          </span>
          <span className="uppercase tracking-wider text-dim">{item.label}</span>
          {item.username &&
            (hidden ? (
              <span className="font-medium text-foreground/90">{item.username}</span>
            ) : (
              <Link
                href={`/user/${encodeURIComponent(item.username)}`}
                className="font-medium text-foreground/90 transition-colors hover:text-accent"
              >
                {item.username}
              </Link>
            ))}
          {item.value && (
            <span className="tabular-nums text-accent-bright">{item.value}</span>
          )}
          <span aria-hidden="true" className="pl-5 text-border-bright">
            /
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className="ticker mb-5 rounded-md border border-white/[0.05] bg-black/30 py-2"
      role="region"
      aria-label={t("label")}
    >
      <div className="ticker-track">
        {tape(false)}
        {tape(true)}
      </div>
    </div>
  );
}
