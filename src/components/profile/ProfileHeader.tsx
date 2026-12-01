import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import type { ProfileUser, UserSummary, UserRank } from "@/lib/db/profile";
import { safeHostname } from "@/lib/url";
import { StreakAura } from "@/components/ui/StreakAura";
import { getStreakTier } from "@/lib/streak-tiers";
import { DAYS_PER_PASS, type StreakState } from "@/lib/streak";
import { formatMonthYear, formatTokensCompact, formatUsd } from "@/lib/format";
import type { KitchenRank, XpProgress } from "@/lib/kitchen-rank";
import { RankChip, XpBar } from "@/components/game/KitchenRankHud";

interface ProfileHeaderProps {
  user: ProfileUser;
  summary: UserSummary;
  rank: UserRank;
  streak: StreakState;
  teams?: Array<{ teamName: string; teamSlug: string }>;
  kitchenRank: KitchenRank;
  totalXp: number;
  xpProgress: XpProgress;
  children?: React.ReactNode;
}

function getInitials(name: string | null, username: string | null): string {
  const source = name ?? username ?? "?";
  return source
    .split(/[\s-]+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export async function ProfileHeader({
  user,
  summary,
  rank,
  streak,
  teams,
  kitchenRank,
  totalXp,
  xpProgress,
  children,
}: ProfileHeaderProps) {
  const t = await getTranslations("profile");
  const totalTokens =
    summary.totalInputTokens +
    summary.totalOutputTokens +
    summary.totalCacheCreation +
    summary.totalCacheRead;

  const currentStreak = streak.current;
  const streakTier = getStreakTier(currentStreak);

  return (
    <div className="panel relative overflow-hidden p-5 sm:p-6">
      {/* A wash of the streak's colour behind the avatar. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-32 h-72 w-72 rounded-full opacity-[0.16] blur-3xl"
        style={{ background: currentStreak > 0 ? streakTier.staticRingColor : "var(--accent)" }}
      />

      {/* User info + share */}
      <div className="relative mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-5">
          <StreakAura streak={currentStreak} size="md">
            {user.image ? (
              <Image
                src={user.image}
                alt={user.githubUsername ?? "User avatar"}
                width={80}
                height={80}
                className="h-20 w-20 rounded-full"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-hover text-2xl font-bold text-muted">
                {getInitials(user.name, user.githubUsername)}
              </div>
            )}
          </StreakAura>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-foreground break-words">
                {user.githubUsername ?? user.name ?? "Anonymous"}
              </h1>
              <RankChip rank={kitchenRank} size="md" />
            </div>
            <p className="mt-1 text-sm text-muted">
              {t("memberSince", { date: formatMonthYear(user.createdAt) })}
            </p>
            {user.cookingUrl && (
              <p className="mt-1 text-sm">
                <span>&#129489;&#8205;&#127859;</span>{" "}
                <a
                  href={user.cookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent transition-colors hover:text-accent/80"
                >
                  {user.cookingLabel || safeHostname(user.cookingUrl)}
                </a>
              </p>
            )}
            {teams && teams.length > 0 && (
              <p className="mt-1 text-sm">
                <span className="text-muted">{t("on")}</span>{" "}
                {teams.map((t, i) => (
                  <span key={t.teamSlug}>
                    {i > 0 && ", "}
                    <Link
                      href={`/team/${t.teamSlug}`}
                      className="font-medium text-accent transition-colors hover:text-accent/80"
                    >
                      {t.teamName}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        </div>
        {children}
      </div>

      {/* XP towards the next kitchen rank */}
      <XpBar className="relative mb-5" totalXp={totalXp} progress={xpProgress} />

      {/* Stat cards grid */}
      <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-5">
        {/* Total Cost */}
        <div className="well p-4">
          <p className="text-xs font-medium text-muted mb-1">{t("cost")}</p>
          <p className="font-mono text-lg font-semibold text-accent">
            {formatUsd(summary.totalCost)}
          </p>
        </div>

        {/* Total Tokens */}
        <div className="well p-4">
          <p className="text-xs font-medium text-muted mb-1">{t("tokens")}</p>
          <p className="font-mono text-lg font-semibold text-foreground">
            {formatTokensCompact(totalTokens)}
          </p>
        </div>

        {/* Active Days */}
        <div className="well p-4">
          <p className="text-xs font-medium text-muted mb-1">{t("daysActive")}</p>
          <p className="font-mono text-lg font-semibold text-foreground">
            {summary.activeDays}
          </p>
        </div>

        {/* Current Streak */}
        <div className="well p-4">
          <p className="text-xs font-medium text-muted mb-1">{t("streak")}</p>
          <p className="font-mono text-lg font-semibold text-foreground">
            {currentStreak > 0 ? (
              <>
                <span className="text-accent">{streakTier.icon || "\uD83D\uDD25"}</span>{" "}
                {currentStreak}d
                {streak.frozen && (
                  <span
                    className="ml-1 text-sm text-sky-400"
                    title={t("frozenNow", { days: streak.frozenFor })}
                  >
                    &#10052;&#65039;
                  </span>
                )}
              </>
            ) : (
              <span className="text-muted">0d</span>
            )}
          </p>
          {(streakTier.tier >= 2 || streak.passesLeft > 0) && (
            <p className="text-[10px] font-medium text-muted mt-0.5">
              {streakTier.tier >= 2 && streakTier.name}
              {streakTier.tier >= 2 && streak.passesLeft > 0 && " \u00B7 "}
              {streak.passesLeft > 0 && (
                <span
                  className="tabular-nums"
                  title={`${t("passesBanked", { count: streak.passesLeft })} \u00B7 ${t("passesExplainer", { days: DAYS_PER_PASS })}`}
                >
                  &#127903; {streak.passesLeft}
                </span>
              )}
            </p>
          )}
        </div>

        {/* Global Rank */}
        <div className="well p-4 col-span-2 sm:col-span-1">
          <p className="text-xs font-medium text-muted mb-1">{t("rank")}</p>
          <p className="font-mono text-lg font-semibold text-marigold">
            #{rank.rank}
          </p>
          <p className="text-xs text-muted">
            {t("top", { percent: String(rank.percentile) })}
          </p>
        </div>
      </div>
    </div>
  );
}
