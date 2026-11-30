// ─── Kitchen Rank System ─────────────────────────────────────────────────────
// XP from earned badges and weekly orders determines rank tier. Cuisine-themed
// progression from Dishwasher to Master Chef. Badge XP alone tops out a little
// past Master Chef; the stars above it are earned week by week through orders.

export type KitchenRank = {
  tier: number;
  title: string;
  minXp: number;
  color: string; // tailwind class
  /** Stars held on top of Master Chef. 0 for every rank below the first star. */
  stars: number;
};

export type XpProgress = {
  current: KitchenRank;
  next: KitchenRank | null;
  xpInTier: number;
  xpNeeded: number;
  percent: number;
};

const KITCHEN_RANKS: KitchenRank[] = [
  { tier: 1, title: "Dishwasher", minXp: 0, color: "text-muted", stars: 0 },
  { tier: 2, title: "Prep Cook", minXp: 20, color: "text-zinc-400", stars: 0 },
  { tier: 3, title: "Line Cook", minXp: 60, color: "text-amber-400", stars: 0 },
  { tier: 4, title: "Sous Chef", minXp: 120, color: "text-orange-400", stars: 0 },
  { tier: 5, title: "Head Chef", minXp: 200, color: "text-red-400", stars: 0 },
  { tier: 6, title: "Executive Chef", minXp: 300, color: "text-purple-400", stars: 0 },
  { tier: 7, title: "Master Chef", minXp: 420, color: "text-yellow-300", stars: 0 },
  { tier: 8, title: "One-Star Chef", minXp: 700, color: "text-yellow-200", stars: 1 },
  { tier: 9, title: "Two-Star Chef", minXp: 1000, color: "text-amber-200", stars: 2 },
  { tier: 10, title: "Three-Star Chef", minXp: 1400, color: "text-rose-200", stars: 3 },
];

/** Hex for each rank's colour, for SVG and gradients where a class won't do. */
export const KITCHEN_RANK_HEX: Record<number, string> = {
  1: "#8e8ea3",
  2: "#a1a1aa",
  3: "#fbbf24",
  4: "#fb923c",
  5: "#f87171",
  6: "#c084fc",
  7: "#fde047",
  8: "#fef08a",
  9: "#fde68a",
  10: "#fecdd3",
};

/**
 * Get the kitchen rank for a given total XP.
 */
export function getKitchenRank(totalXp: number): KitchenRank {
  let rank = KITCHEN_RANKS[0];
  for (const r of KITCHEN_RANKS) {
    if (totalXp >= r.minXp) rank = r;
  }
  return rank;
}

/**
 * Get XP progress within the current rank tier.
 */
export function getXpProgress(totalXp: number): XpProgress {
  const current = getKitchenRank(totalXp);
  const nextIndex = KITCHEN_RANKS.findIndex((r) => r.tier === current.tier) + 1;
  const next = nextIndex < KITCHEN_RANKS.length ? KITCHEN_RANKS[nextIndex] : null;

  if (!next) {
    return { current, next: null, xpInTier: 0, xpNeeded: 0, percent: 100 };
  }

  const xpInTier = totalXp - current.minXp;
  const xpNeeded = next.minXp - current.minXp;
  const percent = Math.min(100, Math.round((xpInTier / xpNeeded) * 100));

  return { current, next, xpInTier, xpNeeded, percent };
}
