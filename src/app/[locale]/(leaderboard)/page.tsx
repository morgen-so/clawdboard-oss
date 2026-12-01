export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/env";
import { seoAlternates } from "@/lib/seo";
import { cachedAuth } from "@/lib/auth";
import { getTranslations } from "next-intl/server";
import {
  getLeaderboardData,
  getUserLeaderboardRow,
  redactStreakPasses,
  getVibeCoderCount,
  getCommunityStatsCached,
  getUserDailyData,
  getUserQuestData,
  getUserRank,
  VALID_PERIODS,
  VALID_SORTS,
  VALID_ORDERS,
  parseDateRange,
  type Period,
  type SortCol,
  type SortOrder,
} from "@/lib/db/cached";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { LeaderboardTable } from "@/components/leaderboard/LeaderboardTable";
import { LeaderboardToggle } from "@/components/leaderboard/LeaderboardToggle";
import { TimeFilter } from "@/components/leaderboard/TimeFilter";
import { HeroSection } from "@/components/leaderboard/HeroSection";
import { SyncBanner } from "@/components/leaderboard/SyncBanner";
import { SyncCountdown } from "@/components/leaderboard/SyncCountdown";
import {
  YourPosition,
  type PlayerState,
  type Rival,
} from "@/components/leaderboard/YourPosition";
import { Podium } from "@/components/leaderboard/Podium";
import { Ticker } from "@/components/leaderboard/Ticker";
import { computeFullBadgeState } from "@/lib/badges";
import { computeQuestLog } from "@/lib/quests";
import { computeStreakState } from "@/lib/streak";
import { BadgePrompt } from "@/components/leaderboard/BadgePrompt";
import { RecapBanner } from "@/components/recaps/RecapBanner";
import { SignInButton } from "@/components/auth/SignInButton";
import { UserNav } from "@/components/auth/UserNav";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { Header } from "@/components/layout/Header";
import { ShareLeaderboard } from "@/components/leaderboard/ShareLeaderboard";
import { formatUsdWhole } from "@/lib/format";
import { cookies } from "next/headers";
import { PERIOD_COOKIE, parsePeriodCookie } from "@/lib/period-cookie";
import { JsonLd } from "@/components/ui/JsonLd";

export const metadata: Metadata = {
  title: "clawdboard — AI Coding Usage Leaderboard",
  description:
    "See who's spending the most on AI coding. Compare usage, costs, streaks, and model breakdowns across developers on the free community leaderboard.",
  alternates: seoAlternates("/"),
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "clawdboard",
  description:
    "Leaderboard for tracking and comparing AI coding usage across developers.",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: env.NEXT_PUBLIC_BASE_URL,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

function buildItemListLd(rows: { githubUsername: string | null; totalCost: string; rank: number }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "AI Coding Usage Leaderboard",
    description: "Top developers ranked by AI coding usage and estimated cost.",
    numberOfItems: rows.length,
    itemListElement: rows
      .filter((r) => r.githubUsername)
      .slice(0, 20)
      .map((r) => ({
        "@type": "ListItem",
        position: r.rank,
        name: r.githubUsername,
        url: `${env.NEXT_PUBLIC_BASE_URL}/user/${r.githubUsername}`,
      })),
  };
}

interface PageProps {
  searchParams: Promise<{ period?: string; sort?: string; order?: string; from?: string; to?: string }>;
}


export default async function LeaderboardPage({ searchParams }: PageProps) {
  const t = await getTranslations("leaderboard");
  const params = await searchParams;
  const saved = parsePeriodCookie((await cookies()).get(PERIOD_COOKIE)?.value);

  // Validate searchParams with defaults (fall back to cookie, then "7d")
  const period: Period = VALID_PERIODS.includes(params.period as Period)
    ? (params.period as Period)
    : saved?.period ?? "7d";
  const sort: SortCol = VALID_SORTS.includes(params.sort as SortCol)
    ? (params.sort as SortCol)
    : "cost";
  const order: SortOrder = VALID_ORDERS.includes(params.order as SortOrder)
    ? (params.order as SortOrder)
    : "desc";

  const range = period === "custom"
    ? parseDateRange(params.from ?? saved?.from, params.to ?? saved?.to)
    : undefined;

  const [{ rows: allRows, totalCount }, session, vibeCoderCount, communityStats, weeklyTop] = await Promise.all([
    getLeaderboardData(period, sort, order, range),
    cachedAuth(),
    getVibeCoderCount(),
    getCommunityStatsCached(),
    // Always fetch 7d top cost for the hero headline (independent of current filter)
    getLeaderboardData("7d", "cost", "desc"),
  ]);

  // Free passes are private — keep other people's out of the page payload.
  const rows = redactStreakPasses(allRows, session?.user?.id);

  // Only query for authenticated users (simple indexed lookups)
  let hasSynced = false;
  let lastSyncAt: Date | null = null;
  let syncIntervalMs: number | null = null;
  let badgePromptDismissed = false;
  let earnedBadgeIds: string[] = [];

  if (session?.user?.id) {
    const [user] = await db
      .select({
        lastSyncAt: users.lastSyncAt,
        syncIntervalMs: users.syncIntervalMs,
        badgePromptDismissedAt: users.badgePromptDismissedAt,
        earnedBadges: users.earnedBadges,
      })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    hasSynced = user?.lastSyncAt !== null;
    lastSyncAt = user?.lastSyncAt ?? null;
    syncIntervalMs = user?.syncIntervalMs ?? null;
    badgePromptDismissed = user?.badgePromptDismissedAt !== null;
    earnedBadgeIds = (user?.earnedBadges ?? []) as string[];
  }

  const displayName = session?.user?.githubUsername ?? session?.user?.name ?? "user";

  // Find the current user's row — try the loaded page first, fall back to a
  // dedicated query for users ranked beyond the initial 100.
  const myRow = session?.user?.id
    ? (rows.find(r => r.userId === session.user!.id)
       ?? await getUserLeaderboardRow(session.user!.id, period, sort, order, range)
       ?? undefined)
    : undefined;

  // The signed-in user's game state for the player card: kitchen rank, XP,
  // this week's orders and whether today's streak day is in yet. Their own
  // data only, so the pass state in it never reaches anyone else.
  let player: PlayerState | undefined;
  if (session?.user?.id && myRow) {
    const [myDailyData, myRank, myQuestData] = await Promise.all([
      getUserDailyData(session.user.id),
      getUserRank(session.user.id),
      getUserQuestData(session.user.id),
    ]);
    const { totalXp, kitchenRank, xpProgress, questLog } = computeFullBadgeState(
      myDailyData,
      myRank,
      earnedBadgeIds,
      myQuestData
    );
    player = {
      badgeState: { totalXp, kitchenRank, xpProgress, questLog },
      streak: computeStreakState(myDailyData),
    };
  }

  // The podium and the "who to chase" line only make sense on the board's
  // natural order: biggest spend first.
  const isDefaultOrder = sort === "cost" && order === "desc";
  const showPodium = isDefaultOrder && rows.length >= 3;

  let rival: Rival | undefined;
  if (myRow && isDefaultOrder) {
    const myCost = Number(myRow.totalCost);
    const neighbour = rows.find(
      (r) => r.rank === (myRow.rank === 1 ? 2 : myRow.rank - 1)
    );
    if (neighbour?.githubUsername) {
      const gap = Math.abs(Number(neighbour.totalCost) - myCost);
      if (gap > 0) {
        rival = {
          kind: myRow.rank === 1 ? "ahead" : "behind",
          username: neighbour.githubUsername,
          rank: neighbour.rank,
          gap,
        };
      }
    }
  }

  // This week's menu is the same for everyone, so the ticker can name it on a
  // public page. An empty history gives the menu with nothing done.
  const thisWeek = computeQuestLog([]).current;

  return (
    <div className="relative min-h-screen">
      {/* JSON-LD */}
      <JsonLd data={jsonLd} />
      <JsonLd data={buildItemListLd(rows)} />


      {/* Recap banner — full-width above header for logged-in users with unseen recaps */}
      {session?.user && hasSynced && <RecapBanner />}

      {/* Sync banner — full-width above header for logged-in users without data */}
      {session?.user && !hasSynced && (
        <SyncBanner username={displayName} />
      )}

      {/* Header */}
      <Header
        linkHome={false}
        subtitle="ai coding leaderboard"
        rightContent={
          session?.user ? (
            <>
              <NotificationBell />
              <UserNav
                name={displayName}
                image={session.user.image}
              />
            </>
          ) : (
            <SignInButton />
          )
        }
      />

      {/* Main content */}
      <main className="relative z-10 mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Hero section for unauthenticated users */}
        {!session?.user && (
          <HeroSection
            vibeCoderCount={vibeCoderCount}
            totalCost={communityStats.totalCost}
            totalTokens={communityStats.totalTokens}
            topWeeklyCost={weeklyTop.rows.length > 0 ? Number(weeklyTop.rows[0].totalCost) : 0}
            longestStreak={communityStats.longestStreak}
          />
        )}

        {/* What's happening on the board right now */}
        <Ticker rows={rows} totalCount={totalCount} week={thisWeek} />

        {/* Individuals/Teams toggle */}
        <LeaderboardToggle active="individuals" />

        {/* Time period filter */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {session?.user ? (
              <h1 className="font-display text-base font-bold text-foreground sm:text-lg">
                <span className="font-mono text-accent mr-2">$</span>
                {t("heading")}
              </h1>
            ) : (
              <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
                <span className="font-mono text-accent mr-2">$</span>
                {t("heading")}
              </h2>
            )}
            {!session?.user && rows.length > 0 && (
              <ShareLeaderboard
                topCost={formatUsdWhole(Number(rows[0].totalCost))}
                leaderboardUrl={env.NEXT_PUBLIC_BASE_URL}
              />
            )}
          </div>
          <TimeFilter current={period} from={range?.from} to={range?.to} />
        </div>

        {/* SEO intro — visually hidden, available to crawlers */}
        {!session?.user && (
          <p className="sr-only">
            <span>{"// "}</span>
            {t("seoIntro")}{" "}
            <Link href="/stats" className="text-accent hover:underline">
              View community-wide usage statistics &rarr;
            </Link>
          </p>
        )}

        {/* Sync countdown for authenticated+synced users */}
        {lastSyncAt && (
          <SyncCountdown
            lastSyncAt={lastSyncAt.toISOString()}
            syncIntervalMs={syncIntervalMs ?? undefined}
          />
        )}

        {/* Pinned "Your Position" row */}
        <YourPosition
          myRow={myRow}
          unsyncedUser={
            session?.user && !hasSynced
              ? {
                  githubUsername: displayName,
                  image: session.user.image ?? null,
                }
              : undefined
          }
          player={player}
          rival={rival}
          period={period}
          rangeFrom={range?.from}
          rangeTo={range?.to}
        />

        {/* Top three on the podium; the table carries on from fourth. */}
        {showPodium && (
          <Podium
            rows={rows}
            currentUserId={session?.user?.id}
            period={period}
            rangeFrom={range?.from}
            rangeTo={range?.to}
          />
        )}

        {/* Leaderboard table */}
        <LeaderboardTable
          key={`${period}-${sort}-${order}-${range?.from ?? ""}-${range?.to ?? ""}`}
          rows={rows}
          skipTop={showPodium ? 3 : 0}
          sort={sort}
          order={order}
          currentUserId={session?.user?.id}
          totalCount={totalCount}
          period={period}
          rangeFrom={range?.from}
          rangeTo={range?.to}
        />
      </main>

      {/* Badge prompt — floating chat bubble for synced users */}
      {session?.user && hasSynced && !badgePromptDismissed && (
        <BadgePrompt
          username={displayName}
          baseUrl={env.NEXT_PUBLIC_BASE_URL}
        />
      )}
    </div>
  );
}
