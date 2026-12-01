// ─── Badge System ────────────────────────────────────────────────────────────
// 43 badges across 3 categories: all-time, daily (best single day), monthly
// (best calendar month). Badges are earned once, permanently. Earned badge IDs
// are persisted on the user record so badges can never be lost once earned.
//
// XP comes from two places: earned badges, and weekly orders (src/lib/quests.ts).

import type { DailyDataRow } from "./db/profile";
import { getKitchenRank, getXpProgress, type XpProgress } from "./kitchen-rank";
import { computeCurrentStreak } from "./streak";
import { computeQuestLog, type QuestData, type QuestLog } from "./quests";

// ─── Types ───────────────────────────────────────────────────────────────────

export type BadgeCategory = "all-time" | "daily" | "monthly";

export type BadgeGroup =
  | "spend"
  | "streak"
  | "rank"
  | "days-active"
  | "daily-spend"
  | "daily-tokens"
  | "monthly-spend"
  | "monthly-days"
  | "perfect-month"
  | "orders";

/** How hard a badge is to get, read off its XP. Drives the medal's colours. */
export type BadgeRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export type BadgeDefinition = {
  id: string;
  category: BadgeCategory;
  group: BadgeGroup;
  label: string;
  description: string;
  threshold: number;
  xp: number;
  celebrationTier: boolean;
};

export type EarnedBadge = {
  definition: BadgeDefinition;
  earned: boolean;
  /** 0 to 100: how far along the user is. 100 once earned. */
  percent: number;
};

export function badgeRarity(definition: BadgeDefinition): BadgeRarity {
  if (definition.xp >= 35) return "legendary";
  if (definition.xp >= 22) return "epic";
  if (definition.xp >= 12) return "rare";
  if (definition.xp >= 8) return "uncommon";
  return "common";
}

export const MAX_PINNED_BADGES = 5;

// ─── Badge Definitions ───────────────────────────────────────────────────────

export const BADGES: BadgeDefinition[] = [
  // ── All Time: Spend ──
  { id: "spend-100", category: "all-time", group: "spend", label: "$100 Lifetime", description: "Spent $100 total on AI coding", threshold: 100, xp: 5, celebrationTier: false },
  { id: "spend-500", category: "all-time", group: "spend", label: "$500 Lifetime", description: "Spent $500 total on AI coding", threshold: 500, xp: 8, celebrationTier: false },
  { id: "spend-1k", category: "all-time", group: "spend", label: "$1K Lifetime", description: "Spent $1,000 total on AI coding", threshold: 1000, xp: 12, celebrationTier: true },
  { id: "spend-5k", category: "all-time", group: "spend", label: "$5K Lifetime", description: "Spent $5,000 total on AI coding", threshold: 5000, xp: 18, celebrationTier: true },
  { id: "spend-10k", category: "all-time", group: "spend", label: "$10K Lifetime", description: "Spent $10,000 total on AI coding", threshold: 10000, xp: 25, celebrationTier: true },
  { id: "spend-25k", category: "all-time", group: "spend", label: "$25K Lifetime", description: "Spent $25,000 total on AI coding", threshold: 25000, xp: 35, celebrationTier: true },

  // ── All Time: Streak ──
  { id: "streak-7", category: "all-time", group: "streak", label: "7-Day Streak", description: "Coded 7 days in a row", threshold: 7, xp: 5, celebrationTier: false },
  { id: "streak-14", category: "all-time", group: "streak", label: "14-Day Streak", description: "Coded 14 days in a row", threshold: 14, xp: 8, celebrationTier: false },
  { id: "streak-30", category: "all-time", group: "streak", label: "30-Day Streak", description: "Coded 30 days in a row", threshold: 30, xp: 15, celebrationTier: true },
  { id: "streak-60", category: "all-time", group: "streak", label: "60-Day Streak", description: "Coded 60 days in a row", threshold: 60, xp: 22, celebrationTier: true },
  { id: "streak-100", category: "all-time", group: "streak", label: "100-Day Streak", description: "Coded 100 days in a row", threshold: 100, xp: 30, celebrationTier: true },
  { id: "streak-200", category: "all-time", group: "streak", label: "Bicentennial", description: "Coded 200 days in a row", threshold: 200, xp: 40, celebrationTier: true },

  // ── All Time: Rank ──
  { id: "rank-top50", category: "all-time", group: "rank", label: "Top 50%", description: "Ranked in the top half of all users", threshold: 50, xp: 5, celebrationTier: false },
  { id: "rank-top25", category: "all-time", group: "rank", label: "Top 25%", description: "Ranked in the top quarter of all users", threshold: 25, xp: 8, celebrationTier: false },
  { id: "rank-top10", category: "all-time", group: "rank", label: "Top 10%", description: "Ranked in the top 10% of all users", threshold: 10, xp: 15, celebrationTier: true },
  { id: "rank-top3", category: "all-time", group: "rank", label: "Top 3", description: "One of the top 3 users on the leaderboard", threshold: 3, xp: 25, celebrationTier: true },
  { id: "rank-1", category: "all-time", group: "rank", label: "#1", description: "The #1 user on the leaderboard", threshold: 1, xp: 40, celebrationTier: true },

  // ── All Time: Days Active ──
  { id: "days-10", category: "all-time", group: "days-active", label: "10 Days Active", description: "Used AI coding tools on 10 distinct days", threshold: 10, xp: 5, celebrationTier: false },
  { id: "days-30", category: "all-time", group: "days-active", label: "30 Days Active", description: "Used AI coding tools on 30 distinct days", threshold: 30, xp: 10, celebrationTier: false },
  { id: "days-100", category: "all-time", group: "days-active", label: "100 Days Active", description: "Used AI coding tools on 100 distinct days", threshold: 100, xp: 18, celebrationTier: true },
  { id: "days-365", category: "all-time", group: "days-active", label: "365 Days Active", description: "Used AI coding tools on 365 distinct days", threshold: 365, xp: 30, celebrationTier: true },

  // ── All Time: Weekly Orders ──
  // Thresholds below 100 count completed orders; the clean-plate ones count
  // weeks with all three orders done (see ordersMetric()).
  { id: "orders-1", category: "all-time", group: "orders", label: "First Order", description: "Completed a weekly order", threshold: 1, xp: 5, celebrationTier: false },
  { id: "orders-10", category: "all-time", group: "orders", label: "Ten Tickets", description: "Completed 10 weekly orders", threshold: 10, xp: 8, celebrationTier: false },
  { id: "orders-50", category: "all-time", group: "orders", label: "Fifty Covers", description: "Completed 50 weekly orders", threshold: 50, xp: 18, celebrationTier: true },
  { id: "clean-plate-1", category: "all-time", group: "orders", label: "Clean Plate", description: "Finished all three orders in one week", threshold: 1, xp: 8, celebrationTier: false },
  { id: "clean-plate-4", category: "all-time", group: "orders", label: "House Regular", description: "Cleared the weekly menu 4 times", threshold: 4, xp: 15, celebrationTier: true },
  { id: "clean-plate-12", category: "all-time", group: "orders", label: "Chef's Table", description: "Cleared the weekly menu 12 times", threshold: 12, xp: 25, celebrationTier: true },

  // ── Daily: Spend ──
  { id: "daily-spend-25", category: "daily", group: "daily-spend", label: "$25 Day", description: "Spent $25 in a single day", threshold: 25, xp: 5, celebrationTier: false },
  { id: "daily-spend-50", category: "daily", group: "daily-spend", label: "$50 Day", description: "Spent $50 in a single day", threshold: 50, xp: 8, celebrationTier: false },
  { id: "daily-spend-100", category: "daily", group: "daily-spend", label: "$100 Day", description: "Spent $100 in a single day", threshold: 100, xp: 12, celebrationTier: true },
  { id: "daily-spend-250", category: "daily", group: "daily-spend", label: "$250 Day", description: "Spent $250 in a single day", threshold: 250, xp: 20, celebrationTier: true },
  { id: "daily-spend-500", category: "daily", group: "daily-spend", label: "$500 Day", description: "Spent $500 in a single day", threshold: 500, xp: 30, celebrationTier: true },

  // ── Daily: Tokens ──
  { id: "daily-tokens-1m", category: "daily", group: "daily-tokens", label: "1M Token Day", description: "Used 1 million tokens in a single day", threshold: 1_000_000, xp: 5, celebrationTier: false },
  { id: "daily-tokens-5m", category: "daily", group: "daily-tokens", label: "5M Token Day", description: "Used 5 million tokens in a single day", threshold: 5_000_000, xp: 10, celebrationTier: true },
  { id: "daily-tokens-10m", category: "daily", group: "daily-tokens", label: "10M Token Day", description: "Used 10 million tokens in a single day", threshold: 10_000_000, xp: 18, celebrationTier: true },

  // ── Monthly: Spend ──
  { id: "monthly-spend-500", category: "monthly", group: "monthly-spend", label: "$500 Month", description: "Spent $500 in a single month", threshold: 500, xp: 8, celebrationTier: false },
  { id: "monthly-spend-1k", category: "monthly", group: "monthly-spend", label: "$1K Month", description: "Spent $1,000 in a single month", threshold: 1000, xp: 12, celebrationTier: true },
  { id: "monthly-spend-2.5k", category: "monthly", group: "monthly-spend", label: "$2.5K Month", description: "Spent $2,500 in a single month", threshold: 2500, xp: 20, celebrationTier: true },
  { id: "monthly-spend-5k", category: "monthly", group: "monthly-spend", label: "$5K Month", description: "Spent $5,000 in a single month", threshold: 5000, xp: 28, celebrationTier: true },
  { id: "monthly-spend-10k", category: "monthly", group: "monthly-spend", label: "$10K Month", description: "Spent $10,000 in a single month", threshold: 10000, xp: 40, celebrationTier: true },

  // ── Monthly: Active Days ──
  { id: "monthly-days-20", category: "monthly", group: "monthly-days", label: "20-Day Month", description: "Active 20 days in a single month", threshold: 20, xp: 8, celebrationTier: false },
  { id: "monthly-days-25", category: "monthly", group: "monthly-days", label: "25-Day Month", description: "Active 25 days in a single month", threshold: 25, xp: 15, celebrationTier: true },

  // ── Monthly: Perfect Month ──
  { id: "perfect-month", category: "monthly", group: "perfect-month", label: "Perfect Month", description: "Active 28+ days in a single month", threshold: 28, xp: 35, celebrationTier: true },
];

// ─── Badge Inputs ────────────────────────────────────────────────────────────

type BadgeInputs = {
  streak: number;
  totalCost: number;
  rank: number;
  totalUsers: number;
  percentile: number;
  totalDaysActive: number;
  bestDayCost: number;
  bestDayTokens: number;
  bestMonthCost: number;
  bestMonthActiveDays: number;
  questsCompleted: number;
  weeksCleared: number;
};

/** What an "orders" badge counts: cleared weeks, or completed orders. */
function ordersMetric(definition: BadgeDefinition, params: BadgeInputs): number {
  return definition.id.startsWith("clean-plate")
    ? params.weeksCleared
    : params.questsCompleted;
}

/**
 * Derive daily/monthly aggregates from raw daily data rows.
 * Computes best single-day cost/tokens, best month cost/active days.
 */
function computeBadgeInputs(allDailyData: DailyDataRow[]): {
  totalDaysActive: number;
  totalCost: number;
  bestDayCost: number;
  bestDayTokens: number;
  bestMonthCost: number;
  bestMonthActiveDays: number;
} {
  let totalCost = 0;
  let bestDayCost = 0;
  let bestDayTokens = 0;
  const monthCosts = new Map<string, number>();
  const monthDays = new Map<string, number>();

  for (const row of allDailyData) {
    const cost = Number(row.totalCost ?? 0);
    totalCost += cost;
    const tokens =
      (row.inputTokens ?? 0) +
      (row.outputTokens ?? 0) +
      (row.cacheCreationTokens ?? 0) +
      (row.cacheReadTokens ?? 0);

    // Best single day
    if (cost > bestDayCost) bestDayCost = cost;
    if (tokens > bestDayTokens) bestDayTokens = tokens;

    // Monthly aggregation (key = "YYYY-MM")
    const monthKey = (row.date ?? "").slice(0, 7);
    if (monthKey) {
      monthCosts.set(monthKey, (monthCosts.get(monthKey) ?? 0) + cost);
      monthDays.set(monthKey, (monthDays.get(monthKey) ?? 0) + 1);
    }
  }

  let bestMonthCost = 0;
  let bestMonthActiveDays = 0;
  for (const cost of monthCosts.values()) {
    if (cost > bestMonthCost) bestMonthCost = cost;
  }
  for (const days of monthDays.values()) {
    if (days > bestMonthActiveDays) bestMonthActiveDays = days;
  }

  return {
    totalDaysActive: allDailyData.length,
    totalCost,
    bestDayCost,
    bestDayTokens,
    bestMonthCost,
    bestMonthActiveDays,
  };
}

// ─── Badge Computation ───────────────────────────────────────────────────────

/**
 * Pure function: compute which badges a user has earned.
 */
function computeBadges(params: BadgeInputs): EarnedBadge[] {
  return BADGES.map((definition) => {
    // Every group but rank is "reach this number"; `value` is where they are.
    let value = 0;
    let earned: boolean | null = null;

    switch (definition.group) {
      case "spend":
        value = params.totalCost;
        break;

      case "streak":
        value = params.streak;
        break;

      case "rank":
        if (definition.id === "rank-top3" || definition.id === "rank-1") {
          earned = params.totalUsers > 0 && params.rank <= definition.threshold;
        } else {
          earned =
            params.totalUsers > 0 &&
            (100 - params.percentile) <= definition.threshold;
        }
        break;

      case "days-active":
        value = params.totalDaysActive;
        break;

      case "daily-spend":
        value = params.bestDayCost;
        break;

      case "daily-tokens":
        value = params.bestDayTokens;
        break;

      case "monthly-spend":
        value = params.bestMonthCost;
        break;

      case "monthly-days":
      case "perfect-month":
        value = params.bestMonthActiveDays;
        break;

      case "orders":
        value = ordersMetric(definition, params);
        break;
    }

    if (earned === null) earned = value >= definition.threshold;

    // Rank badges move both ways with the board, so they have no meaningful
    // "percent there": they read as 0 until earned.
    const percent = earned
      ? 100
      : definition.group === "rank"
        ? 0
        : Math.max(
            0,
            Math.min(99, Math.floor((value / definition.threshold) * 100))
          );

    return { definition, earned, percent };
  });
}

/**
 * Compute total XP from earned badges.
 */
function computeTotalXp(badges: EarnedBadge[]): number {
  return badges
    .filter((b) => b.earned)
    .reduce((sum, b) => sum + b.definition.xp, 0);
}

// ─── Full Badge State ─────────────────────────────────────────────────────────

export type BadgeState = {
  badges: EarnedBadge[];
  /** Badge XP plus order XP: what the kitchen rank is read from. */
  totalXp: number;
  /** XP from earned badges alone. */
  badgeXp: number;
  /** This week's orders and the running order totals. */
  questLog: QuestLog;
  kitchenRank: ReturnType<typeof getKitchenRank>;
  xpProgress: XpProgress;
  /** All earned badge IDs (previously earned + newly earned), ready for persistence. */
  allEarnedIds: string[];
  /** Badge IDs earned for the first time this computation (subset of allEarnedIds). */
  newlyEarnedIds: string[];
  /** True when no badges were previously persisted (first profile visit). */
  isFirstComputation: boolean;
};

/**
 * One-call helper: compute everything badge-related from daily data + rank info.
 * Used by both the profile page and settings page.
 *
 * Accepts optional previouslyEarnedBadgeIds so badges persist forever once
 * earned. Streak badges use current (active) streak only — historical streaks
 * don't count. Returns newlyEarnedIds for the caller to persist.
 *
 * `questData` is what weekly orders read beyond the daily rows (see
 * getUserQuestData). Without it, variety orders read as untouched and rivalry
 * orders as unranked, so pass it wherever XP is shown.
 */
export function computeFullBadgeState(
  allDailyData: DailyDataRow[],
  rankInfo: { rank: number; totalUsers: number; percentile: number },
  previouslyEarnedBadgeIds: string[] = [],
  questData?: QuestData,
): BadgeState {
  const { totalCost, ...restInputs } = computeBadgeInputs(allDailyData);
  const currentStreak = computeCurrentStreak(allDailyData);
  const questLog = computeQuestLog(allDailyData, questData);
  const badges = computeBadges({
    streak: currentStreak,
    totalCost,
    rank: rankInfo.rank,
    totalUsers: rankInfo.totalUsers,
    percentile: rankInfo.percentile,
    questsCompleted: questLog.questsCompleted,
    weeksCleared: questLog.weeksCleared,
    ...restInputs,
  });

  // Merge previously earned badges so they can never be "lost"
  const previouslyEarnedSet = new Set(previouslyEarnedBadgeIds);
  const mergedBadges = badges.map((badge) =>
    !badge.earned && previouslyEarnedSet.has(badge.definition.id)
      ? { ...badge, earned: true, percent: 100 }
      : badge
  );

  const badgeXp = computeTotalXp(mergedBadges);
  const totalXp = badgeXp + questLog.totalXp;

  // Compute all earned IDs and which are newly earned (for persistence)
  const allEarnedIds = mergedBadges
    .filter((b) => b.earned)
    .map((b) => b.definition.id);
  const newlyEarnedIds = allEarnedIds.filter(
    (id) => !previouslyEarnedSet.has(id)
  );

  return {
    badges: mergedBadges,
    totalXp,
    badgeXp,
    questLog,
    kitchenRank: getKitchenRank(totalXp),
    xpProgress: getXpProgress(totalXp),
    allEarnedIds,
    newlyEarnedIds,
    isFirstComputation: previouslyEarnedBadgeIds.length === 0,
  };
}
