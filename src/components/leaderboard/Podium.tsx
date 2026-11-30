import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { LeaderboardRow } from "@/lib/db/leaderboard";
import { StreakAura } from "@/components/ui/StreakAura";
import { StreakBadge } from "./StreakBadge";
import { RankMovement } from "./RankMovement";
import { buildProfileHref } from "@/lib/url";
import { formatCostNumber, formatTokensCompact } from "@/lib/format";

interface PodiumProps {
  /** The top three rows, in rank order. */
  rows: LeaderboardRow[];
  currentUserId?: string;
  period?: string;
  rangeFrom?: string;
  rangeTo?: string;
}

const PLACES = {
  1: {
    // Centre column, tallest step.
    order: "order-2",
    lift: "sm:pb-9",
    metal: "from-amber-300 via-accent to-amber-600",
    text: "text-amber-300",
    edge: "border-amber-400/35",
    glow: "shadow-[0_24px_60px_-28px_rgba(249,166,21,0.7)]",
  },
  2: {
    order: "order-1",
    lift: "sm:pb-5",
    metal: "from-zinc-100 via-zinc-300 to-zinc-500",
    text: "text-zinc-100",
    edge: "border-zinc-400/25",
    glow: "",
  },
  3: {
    order: "order-3",
    lift: "",
    metal: "from-orange-300 via-amber-600 to-amber-800",
    text: "text-orange-200",
    edge: "border-amber-700/35",
    glow: "",
  },
} as const;

/** A pixel crown, because first place should look like it. */
function Crown({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 11 8"
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path
        fill="#FFC65C"
        d="M0 1h1v1H0zM5 0h1v1H5zM10 1h1v1h-1zM0 2h2v1H0zM4 1h3v1H4zM9 2h2v1H9zM0 3h3v1H0zM4 2h3v2H4zM8 3h3v1H8zM0 4h11v2H0z"
      />
      <path fill="#F9A615" d="M0 6h11v2H0z" />
      <path fill="#FF6B35" d="M2 6h1v1H2zM5 6h1v1H5zM8 6h1v1H8z" />
    </svg>
  );
}

function Step({
  row,
  isCurrentUser,
  period,
  rangeFrom,
  rangeTo,
}: {
  row: LeaderboardRow;
  isCurrentUser: boolean;
  period?: string;
  rangeFrom?: string;
  rangeTo?: string;
}) {
  const t = useTranslations("leaderboard");
  const locale = useLocale();
  const place = PLACES[row.rank as 1 | 2 | 3];
  const first = row.rank === 1;
  const name = row.githubUsername ?? t("anonymous");
  const initials = row.githubUsername
    ? row.githubUsername.slice(0, 2).toUpperCase()
    : "??";
  const avatar = first ? 64 : 48;

  const body = (
    <div
      className={`panel relative flex h-full flex-col items-center px-2 pt-6 pb-4 text-center transition-transform duration-200 group-hover:-translate-y-1 sm:px-4 ${place.edge} ${place.glow} ${place.lift}`}
    >
      {/* The metal edge along the top of the step. */}
      <span
        aria-hidden="true"
        className={`absolute inset-x-4 top-0 h-[3px] rounded-b-full bg-gradient-to-r ${place.metal}`}
      />

      <div className="relative">
        {first && (
          <Crown className="absolute -top-5 left-1/2 z-10 h-4 w-[22px] -translate-x-1/2 animate-crown-bob drop-shadow-[0_0_6px_rgba(249,166,21,0.7)]" />
        )}
        <StreakAura streak={row.currentStreak} size={first ? "md" : "sm"}>
          {row.image ? (
            <Image
              src={row.image}
              alt=""
              width={avatar}
              height={avatar}
              className={`rounded-full ${first ? "h-14 w-14 sm:h-16 sm:w-16" : "h-10 w-10 sm:h-12 sm:w-12"}`}
            />
          ) : (
            <div
              className={`flex items-center justify-center rounded-full bg-border font-mono text-xs font-medium text-muted ${first ? "h-14 w-14 sm:h-16 sm:w-16" : "h-10 w-10 sm:h-12 sm:w-12"}`}
            >
              {initials}
            </div>
          )}
        </StreakAura>
        <span
          className={`absolute -bottom-2 left-1/2 flex h-5 min-w-5 -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-b px-1 font-mono text-[11px] font-bold text-background ${place.metal}`}
        >
          {row.rank}
        </span>
      </div>

      <p className="mt-4 flex max-w-full items-center gap-1.5 font-mono text-xs font-semibold text-foreground sm:text-sm">
        <span className="truncate">{name}</span>
        {isCurrentUser && (
          <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-accent">
            {t("you")}
          </span>
        )}
      </p>

      <p
        className={`mt-1 font-display font-extrabold tabular-nums tracking-tight ${
          first ? "text-marigold text-xl sm:text-3xl" : `text-base sm:text-xl ${place.text}`
        }`}
      >
        ${formatCostNumber(row.totalCost, locale)}
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[10px] text-dim sm:text-[11px]">
        <span className="hidden tabular-nums sm:inline">
          {formatTokensCompact(Number(row.totalTokens), locale)} {t("tokens")}
        </span>
        {row.currentStreak > 0 && (
          <StreakBadge
            count={row.currentStreak}
            passes={row.streakPasses}
            frozenFor={row.streakFrozenFor}
          />
        )}
        {(row.isNew || !!row.rankDelta) && (
          <span className="hidden sm:inline">
            <RankMovement delta={row.rankDelta} isNew={row.isNew} />
          </span>
        )}
      </div>
    </div>
  );

  return (
    <li className={`group min-w-0 flex-1 ${place.order}`}>
      {row.githubUsername ? (
        <Link
          href={buildProfileHref(row.githubUsername, period, rangeFrom, rangeTo)}
          className="block h-full rounded-[var(--radius-lg)]"
          aria-label={`#${row.rank} ${name}`}
        >
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}

/** The top three on steps: second, first, third, like the real thing. */
export function Podium({ rows, currentUserId, period, rangeFrom, rangeTo }: PodiumProps) {
  if (rows.length < 3) return null;

  return (
    <ol className="mb-4 flex items-end gap-2 pt-5 sm:gap-3">
      {rows.slice(0, 3).map((row) => (
        <Step
          key={row.userId}
          row={row}
          isCurrentUser={row.userId === currentUserId}
          period={period}
          rangeFrom={rangeFrom}
          rangeTo={rangeTo}
        />
      ))}
    </ol>
  );
}
