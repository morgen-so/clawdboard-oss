import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { type LeaderboardRow } from "@/lib/db/leaderboard";
import { formatCostNumber, formatTokensCompact } from "@/lib/format";
import { StreakAura } from "@/components/ui/StreakAura";
import { getStreakTier } from "@/lib/streak-tiers";
import { utcToday, type StreakState } from "@/lib/streak";
import type { BadgeState } from "@/lib/badges";
import { buildProfileHref } from "@/lib/url";
import { getLocale, getTranslations } from "next-intl/server";
import { RankChip, XpBar } from "@/components/game/KitchenRankHud";
import { QuestList } from "@/components/game/QuestBoard";
import { DayCountdown } from "@/components/game/QuestCountdown";
import { QuestToaster } from "@/components/game/QuestToaster";
import { RankMovement } from "./RankMovement";

/** The neighbour worth chasing (or holding off) on the current board. */
export interface Rival {
  /** "behind": they're one place above you. "ahead": you lead them. */
  kind: "behind" | "ahead";
  username: string;
  rank: number;
  /** Dollars between you, always positive. */
  gap: number;
}

/** The signed-in user's game state. Theirs alone: it carries pass state. */
export interface PlayerState {
  badgeState: Pick<BadgeState, "totalXp" | "kitchenRank" | "xpProgress" | "questLog">;
  streak: StreakState;
}

interface YourPositionProps {
  myRow?: LeaderboardRow;
  unsyncedUser?: { githubUsername: string; image: string | null };
  player?: PlayerState;
  rival?: Rival;
  period?: string;
  rangeFrom?: string;
  rangeTo?: string;
}

export async function YourPosition({
  myRow,
  unsyncedUser,
  player,
  rival,
  period,
  rangeFrom,
  rangeTo,
}: YourPositionProps) {
  if (!myRow && !unsyncedUser) return null;

  if (!myRow) {
    return unsyncedUser ? <UnsyncedCard {...unsyncedUser} /> : null;
  }

  return (
    <PlayerCard
      row={myRow}
      player={player}
      rival={rival}
      period={period}
      rangeFrom={rangeFrom}
      rangeTo={rangeTo}
    />
  );
}

function Avatar({
  image,
  username,
  className,
  size,
}: {
  image: string | null;
  username: string;
  className: string;
  size: number;
}) {
  return image ? (
    <Image
      src={image}
      alt=""
      width={size}
      height={size}
      className={`rounded-full ${className}`}
    />
  ) : (
    <div
      className={`flex items-center justify-center rounded-full bg-border font-mono text-xs font-medium text-muted ${className}`}
    >
      {username.slice(0, 2).toUpperCase()}
    </div>
  );
}

async function PlayerCard({
  row,
  player,
  rival,
  period,
  rangeFrom,
  rangeTo,
}: {
  row: LeaderboardRow;
  player?: PlayerState;
  rival?: Rival;
  period?: string;
  rangeFrom?: string;
  rangeTo?: string;
}) {
  const t = await getTranslations("leaderboard");
  const tPlayer = await getTranslations("player");
  const locale = await getLocale();

  const username = row.githubUsername ?? row.userId;
  const href = buildProfileHref(username, period, rangeFrom, rangeTo);
  const streakTier = getStreakTier(row.currentStreak);
  const hasOrders = !!player?.badgeState.questLog.current;

  return (
    <>
    {/* Outside the card: the card animates in with a transform, which would
        otherwise trap this fixed-position toast inside it. */}
    {player && (
      <QuestToaster
        username={username}
        week={player.badgeState.questLog.current}
      />
    )}
    <section
      className="panel-accent mb-5 animate-pop-in"
      aria-label={tPlayer("label")}
    >
      <div className="flex items-center justify-between px-4 pt-3 sm:px-5">
        <span className="font-mono text-[10px] font-medium tracking-widest text-accent/60">
          <span className="select-none text-accent/40">$ </span>whoami
        </span>
        <Link
          href={href}
          className="font-mono text-[11px] text-muted transition-colors hover:text-accent"
        >
          {tPlayer("viewProfile")} &rarr;
        </Link>
      </div>

      <div
        className={`grid gap-x-8 gap-y-5 px-4 pb-4 pt-3 sm:px-5 sm:pb-5 ${
          hasOrders ? "md:grid-cols-[minmax(0,1fr)_minmax(0,300px)]" : ""
        }`}
      >
        {/* Who you are and where you stand */}
        <div className="min-w-0">
          <div className="flex items-center gap-3.5">
            <StreakAura streak={row.currentStreak} size="md">
              <Avatar
                image={row.image}
                username={username}
                size={52}
                className="h-[52px] w-[52px]"
              />
            </StreakAura>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg font-bold leading-tight text-foreground">
                {username}
              </p>
              {player && (
                <div className="mt-1">
                  <RankChip rank={player.badgeState.kitchenRank} />
                </div>
              )}
            </div>
            <div className="text-right">
              <p className="font-display text-3xl font-extrabold leading-none tabular-nums text-marigold">
                #{row.rank}
              </p>
              <p className="mt-1 h-4">
                <RankMovement delta={row.rankDelta} isNew={row.isNew} />
              </p>
            </div>
          </div>

          {player && (
            <XpBar
              className="mt-4"
              totalXp={player.badgeState.totalXp}
              progress={player.badgeState.xpProgress}
            />
          )}

          <dl className="mt-4 grid grid-cols-3 gap-2">
            <div className="well px-3 py-2">
              <dt className="eyebrow">{t("spent")}</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                ${formatCostNumber(row.totalCost, locale)}
              </dd>
            </div>
            <div className="well px-3 py-2">
              <dt className="eyebrow">{t("tokens")}</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                {formatTokensCompact(Number(row.totalTokens), locale)}
              </dd>
            </div>
            <div className="well px-3 py-2">
              <dt className="eyebrow">{t("streak")}</dt>
              <dd
                className={`mt-0.5 truncate font-mono text-sm font-semibold tabular-nums ${
                  row.currentStreak > 0 ? streakTier.textColor : "text-muted"
                }`}
              >
                {streakTier.icon && row.currentStreak > 0 ? `${streakTier.icon} ` : ""}
                {row.currentStreak}d
                {streakTier.tier >= 2 && (
                  <span className="ml-1.5 hidden text-[10px] font-medium opacity-70 sm:inline">
                    {streakTier.name}
                  </span>
                )}
              </dd>
            </div>
          </dl>

          <ul className="mt-3 space-y-1.5 font-mono text-[11px]">
            {rival && (
              <li className="flex items-start gap-2 text-foreground/80">
                <span aria-hidden="true" className="text-accent">
                  {rival.kind === "behind" ? "▲" : "♛"}
                </span>
                <span>
                  {tPlayer.rich(rival.kind === "behind" ? "chase" : "lead", {
                    gap: `$${formatCostNumber(rival.gap, locale)}`,
                    rank: rival.rank,
                    user: () => (
                      <Link
                        href={buildProfileHref(rival.username, period, rangeFrom, rangeTo)}
                        className="font-semibold text-accent transition-colors hover:text-accent-bright"
                      >
                        {rival.username}
                      </Link>
                    ),
                    b: (chunks) => (
                      <span className="font-semibold tabular-nums text-foreground">
                        {chunks}
                      </span>
                    ),
                  })}
                </span>
              </li>
            )}
            {player && <StreakStatus streak={player.streak} />}
          </ul>
        </div>

        {/* This week's orders */}
        {hasOrders && player && (
          <div className="border-t border-accent/10 pt-4 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <QuestList questLog={player.badgeState.questLog} />
          </div>
        )}
      </div>

    </section>
    </>
  );
}

/** One line on whether today still needs doing. Only ever shown to its owner. */
async function StreakStatus({ streak }: { streak: StreakState }) {
  const t = await getTranslations("player");
  const today = utcToday();

  if (streak.current === 0) {
    return (
      <li className="flex items-start gap-2 text-muted">
        <span aria-hidden="true">{"○"}</span>
        <span>{t("streakStart")}</span>
      </li>
    );
  }

  // ">=" rather than "===": a sync from a clock that is already on tomorrow
  // still means today is covered.
  if (streak.lastActive !== null && streak.lastActive >= today) {
    return (
      <li className="flex items-start gap-2 text-success">
        <span aria-hidden="true">{"✓"}</span>
        <span>{t("streakSafe", { count: streak.current })}</span>
      </li>
    );
  }

  if (streak.frozen) {
    return (
      <li className="flex items-start gap-2 text-sky-300">
        <span aria-hidden="true">&#10052;&#65039;</span>
        <span>{t("streakFrozen", { days: streak.frozenFor })}</span>
      </li>
    );
  }

  // Alive, nothing synced for today yet. A banked pass would cover a miss, so
  // only a streak with no passes is really on the line.
  const covered = streak.passesLeft > 0;
  return (
    <li
      className={`flex items-start gap-2 ${covered ? "text-foreground/70" : "text-amber-300"}`}
    >
      <span aria-hidden="true" className={covered ? "" : "animate-urgent"}>
        {"⏳"}
      </span>
      <span>
        {t.rich(covered ? "streakPendingCovered" : "streakPending", {
          count: streak.current,
          time: () => <DayCountdown className="font-semibold" />,
        })}
      </span>
    </li>
  );
}

async function UnsyncedCard({
  githubUsername,
  image,
}: {
  githubUsername: string;
  image: string | null;
}) {
  const t = await getTranslations("leaderboard");

  return (
    <div className="panel-accent mb-5">
      <div className="px-4 pt-3 pb-1">
        <span className="font-mono text-[10px] font-medium tracking-widest text-accent/60">
          <span className="select-none text-accent/40">$ </span>whoami
        </span>
      </div>
      <Link
        href="/dashboard"
        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/[0.04]"
      >
        <Avatar
          image={image}
          username={githubUsername}
          size={28}
          className="h-7 w-7 flex-shrink-0 ring-1 ring-border"
        />
        <span className="font-mono text-sm font-medium text-foreground/80">
          {githubUsername}
        </span>
        <span className="ml-auto font-mono text-sm font-medium text-accent transition-colors group-hover:text-accent/80">
          {t("syncYourData")} &rarr;
        </span>
      </Link>
    </div>
  );
}
