// ─── Weekly orders (quests) ─────────────────────────────────────────────────
// Every week (Monday to Sunday, UTC) the kitchen puts up a menu of three
// orders: a starter, a main and a chef's special. Everyone gets the same menu.
// Finishing an order pays XP, and clearing all three pays a bonus.
//
// Nothing here is stored. A week's menu is a pure function of its date, and an
// order's progress is a pure function of the user's daily rows, so the XP a
// user has from orders can be recomputed from their history at any time. That
// is also the constraint: changing what a past week asked for changes XP
// people already have. To change the rotation, add a season; never edit one
// that has started.
//
// Orders reward showing up and beating your own recent numbers. Volume orders
// are measured in tokens against the user's own history, never in dollars or
// against anyone else, so a small account and a huge one play the same game.

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ─── Types ──────────────────────────────────────────────────────────────────

export type QuestCourse = "starter" | "main" | "special";

export type QuestId =
  | "mise-en-place"
  | "weekend-shift"
  | "back-to-back"
  | "warm-up"
  | "full-service"
  | "on-a-roll"
  | "turn-up-the-heat"
  | "rush-hour"
  | "double-shift"
  | "no-days-off"
  | "rolling-boil"
  | "signature-dish"
  | "dinner-rush"
  | "second-helping";

/** How an order's progress is counted, which is also how it is displayed. */
export type QuestUnit = "days" | "tokens";

type QuestMetric =
  /** Distinct active days in the week. */
  | "activeDays"
  /** Active days among Saturday and Sunday. */
  | "weekendDays"
  /** Longest run of consecutive active days inside the week. */
  | "longestRun"
  /** Days with more tokens than the user's usual active day. */
  | "daysAboveUsual"
  /** Tokens this week, against last week's total. */
  | "tokensVsLastWeek"
  /** Tokens this week, against last week's total plus a quarter. */
  | "tokensVsLastWeekPlus"
  /** Best single day this week, against the best day of the 4 weeks before. */
  | "bestDayVsRecent";

interface QuestDefinition {
  id: QuestId;
  course: QuestCourse;
  metric: QuestMetric;
  /** Fixed target. Relative metrics derive theirs from the user's history. */
  target?: number;
}

export interface QuestProgress {
  id: QuestId;
  course: QuestCourse;
  unit: QuestUnit;
  xp: number;
  value: number;
  target: number;
  done: boolean;
  /** 0 to 100, for progress bars. */
  percent: number;
}

export interface WeekQuests {
  /** Season number, starting at 1. */
  season: number;
  /** Week number inside the season, starting at 1. */
  week: number;
  /** Monday of the week ("YYYY-MM-DD", UTC). */
  weekStart: string;
  /** Sunday of the week ("YYYY-MM-DD", UTC). */
  weekEnd: string;
  quests: QuestProgress[];
  /** True when all three orders are done. */
  cleared: boolean;
  /** XP earned this week so far, clean-plate bonus included. */
  xpEarned: number;
  /** XP on offer this week, clean-plate bonus included. */
  xpAvailable: number;
}

export interface QuestLog {
  /** The week `today` falls in, or null before the first season starts. */
  current: WeekQuests | null;
  /** XP from every order ever completed, bonuses included. */
  totalXp: number;
  /** Orders completed, all weeks. */
  questsCompleted: number;
  /** Weeks with all three orders done. */
  weeksCleared: number;
  /** Cleared weeks in a row, up to and including the latest finished week (and
   *  this week once it is cleared). */
  clearStreak: number;
}

// ─── Rules ──────────────────────────────────────────────────────────────────

export const QUEST_XP: Record<QuestCourse, number> = {
  starter: 2,
  main: 4,
  special: 6,
};

/** Bonus for finishing all three orders in a week. */
export const CLEAN_PLATE_XP = 3;

/** Days of history before a week that set the user's "usual" pace. */
const BASELINE_DAYS = 28;

const QUESTS: Record<QuestId, QuestDefinition> = {
  // Starters
  "mise-en-place": { id: "mise-en-place", course: "starter", metric: "activeDays", target: 3 },
  "weekend-shift": { id: "weekend-shift", course: "starter", metric: "weekendDays", target: 1 },
  "back-to-back": { id: "back-to-back", course: "starter", metric: "longestRun", target: 2 },
  "warm-up": { id: "warm-up", course: "starter", metric: "daysAboveUsual", target: 1 },
  // Mains
  "full-service": { id: "full-service", course: "main", metric: "activeDays", target: 5 },
  "on-a-roll": { id: "on-a-roll", course: "main", metric: "longestRun", target: 4 },
  "turn-up-the-heat": { id: "turn-up-the-heat", course: "main", metric: "tokensVsLastWeek" },
  "rush-hour": { id: "rush-hour", course: "main", metric: "daysAboveUsual", target: 3 },
  "double-shift": { id: "double-shift", course: "main", metric: "weekendDays", target: 2 },
  // Chef's specials
  "no-days-off": { id: "no-days-off", course: "special", metric: "activeDays", target: 7 },
  "rolling-boil": { id: "rolling-boil", course: "special", metric: "longestRun", target: 6 },
  "signature-dish": { id: "signature-dish", course: "special", metric: "bestDayVsRecent" },
  "dinner-rush": { id: "dinner-rush", course: "special", metric: "daysAboveUsual", target: 5 },
  "second-helping": { id: "second-helping", course: "special", metric: "tokensVsLastWeekPlus" },
};

type Menu = readonly [starter: QuestId, main: QuestId, special: QuestId];

interface Season {
  /** First Monday of the season ("YYYY-MM-DD", UTC). */
  start: string;
  /** Menus in rotation; week N of the season serves menus[(N - 1) % length]. */
  menus: readonly Menu[];
}

/**
 * Seasons, oldest first. Each menu mixes a consistency order, a rhythm order
 * and a volume order so no week is three versions of the same ask, and none of
 * them can become impossible before the weekend.
 *
 * Append a season to change the rotation. Editing a started season rewrites
 * the XP of everyone who played it.
 */
const SEASONS: readonly Season[] = [
  {
    start: "2026-11-30",
    menus: [
      ["mise-en-place", "turn-up-the-heat", "rolling-boil"],
      ["weekend-shift", "rush-hour", "no-days-off"],
      ["back-to-back", "full-service", "signature-dish"],
      ["warm-up", "on-a-roll", "dinner-rush"],
      ["mise-en-place", "double-shift", "second-helping"],
      ["back-to-back", "turn-up-the-heat", "no-days-off"],
      ["weekend-shift", "full-service", "signature-dish"],
      ["warm-up", "rush-hour", "rolling-boil"],
    ],
  },
];

// ─── Dates ──────────────────────────────────────────────────────────────────

function toDayNumber(iso: string): number {
  return Math.floor(Date.parse(`${iso}T00:00:00Z`) / MS_PER_DAY);
}

function toIsoDate(dayNumber: number): string {
  return new Date(dayNumber * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Day number of the Monday on or before the given day. Day 0 was a Thursday. */
function mondayOf(dayNumber: number): number {
  return dayNumber - ((((dayNumber + 3) % 7) + 7) % 7);
}

/**
 * Season start days, oldest first. QUESTS_LIVE_FROM moves the first season's
 * start for local dev, so seeded history (which sits in the past) has weeks to
 * show. Read server-side only.
 */
function seasonStarts(liveFrom?: string): number[] {
  const override =
    liveFrom ??
    (typeof process !== "undefined" ? process.env.QUESTS_LIVE_FROM : undefined);
  return SEASONS.map((season, i) =>
    mondayOf(
      toDayNumber(
        i === 0 && override && ISO_DATE_RE.test(override)
          ? override
          : season.start
      )
    )
  );
}

/** Milliseconds from `now` until the current week's menu is replaced. */
export function msUntilWeekEnds(now: number = Date.now()): number {
  const nextMonday = mondayOf(Math.floor(now / MS_PER_DAY)) + 7;
  return nextMonday * MS_PER_DAY - now;
}

// ─── Evaluation ─────────────────────────────────────────────────────────────

export interface QuestDailyRow {
  date: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cacheCreationTokens: number | null;
  cacheReadTokens: number | null;
}

/** Tokens per active day, keyed by day number. Days with no row are absent. */
function tokensByDay(rows: QuestDailyRow[]): Map<number, number> {
  const byDay = new Map<number, number>();
  for (const row of rows) {
    if (!row.date || !ISO_DATE_RE.test(row.date)) continue;
    const day = toDayNumber(row.date);
    if (!Number.isFinite(day)) continue;
    const tokens =
      Number(row.inputTokens ?? 0) +
      Number(row.outputTokens ?? 0) +
      Number(row.cacheCreationTokens ?? 0) +
      Number(row.cacheReadTokens ?? 0);
    byDay.set(day, (byDay.get(day) ?? 0) + tokens);
  }
  return byDay;
}

function sumRange(byDay: Map<number, number>, from: number, to: number): number {
  let total = 0;
  for (let d = from; d <= to; d++) total += byDay.get(d) ?? 0;
  return total;
}

function maxRange(byDay: Map<number, number>, from: number, to: number): number {
  let best = 0;
  for (let d = from; d <= to; d++) best = Math.max(best, byDay.get(d) ?? 0);
  return best;
}

function measure(
  def: QuestDefinition,
  byDay: Map<number, number>,
  monday: number
): { value: number; target: number; unit: QuestUnit } {
  const sunday = monday + 6;
  const active = (d: number) => byDay.has(d);

  switch (def.metric) {
    case "activeDays": {
      let value = 0;
      for (let d = monday; d <= sunday; d++) if (active(d)) value++;
      return { value, target: def.target!, unit: "days" };
    }
    case "weekendDays": {
      const value = (active(sunday - 1) ? 1 : 0) + (active(sunday) ? 1 : 0);
      return { value, target: def.target!, unit: "days" };
    }
    case "longestRun": {
      let value = 0;
      let run = 0;
      for (let d = monday; d <= sunday; d++) {
        run = active(d) ? run + 1 : 0;
        value = Math.max(value, run);
      }
      return { value, target: def.target!, unit: "days" };
    }
    case "daysAboveUsual": {
      // "Usual" is the average active day over the four weeks before this one.
      // With no history any active day counts: a newcomer isn't locked out.
      let total = 0;
      let days = 0;
      for (let d = monday - BASELINE_DAYS; d < monday; d++) {
        if (active(d)) {
          total += byDay.get(d)!;
          days++;
        }
      }
      const usual = days > 0 ? total / days : 0;
      let value = 0;
      for (let d = monday; d <= sunday; d++) {
        if (active(d) && byDay.get(d)! > usual) value++;
      }
      return { value, target: def.target!, unit: "days" };
    }
    case "tokensVsLastWeek":
    case "tokensVsLastWeekPlus": {
      const lastWeek = sumRange(byDay, monday - 7, monday - 1);
      const factor = def.metric === "tokensVsLastWeekPlus" ? 1.25 : 1;
      // Beat it, don't tie it. A quiet last week still asks for something.
      const target = Math.floor(lastWeek * factor) + 1;
      return { value: sumRange(byDay, monday, sunday), target, unit: "tokens" };
    }
    case "bestDayVsRecent": {
      const target = maxRange(byDay, monday - BASELINE_DAYS, monday - 1) + 1;
      return { value: maxRange(byDay, monday, sunday), target, unit: "tokens" };
    }
  }
}

function evaluateWeek(
  byDay: Map<number, number>,
  monday: number,
  starts: number[]
): WeekQuests | null {
  // The season in effect is the latest one that has started by this week.
  let seasonIndex = -1;
  for (let i = 0; i < starts.length; i++) {
    if (starts[i] <= monday) seasonIndex = i;
  }
  if (seasonIndex < 0) return null;

  const weekIndex = Math.floor((monday - starts[seasonIndex]) / 7);
  const { menus } = SEASONS[seasonIndex];
  const menu = menus[weekIndex % menus.length];

  const quests = menu.map((id): QuestProgress => {
    const def = QUESTS[id];
    const { value, target, unit } = measure(def, byDay, monday);
    const done = value >= target;
    return {
      id,
      course: def.course,
      unit,
      xp: QUEST_XP[def.course],
      value,
      target,
      done,
      percent: done ? 100 : Math.max(0, Math.floor((value / target) * 100)),
    };
  });

  const cleared = quests.every((q) => q.done);
  const xpEarned =
    quests.reduce((sum, q) => sum + (q.done ? q.xp : 0), 0) +
    (cleared ? CLEAN_PLATE_XP : 0);
  const xpAvailable =
    quests.reduce((sum, q) => sum + q.xp, 0) + CLEAN_PLATE_XP;

  return {
    season: seasonIndex + 1,
    week: weekIndex + 1,
    weekStart: toIsoDate(monday),
    weekEnd: toIsoDate(monday + 6),
    quests,
    cleared,
    xpEarned,
    xpAvailable,
  };
}

/**
 * Everything order-related for a user: this week's menu with their progress,
 * and the running totals across every week since the first season started.
 */
export function computeQuestLog(
  dailyRows: QuestDailyRow[],
  today: string = new Date().toISOString().slice(0, 10),
  liveFrom?: string
): QuestLog {
  const starts = seasonStarts(liveFrom);
  const byDay = tokensByDay(dailyRows);
  const thisMonday = mondayOf(toDayNumber(today));

  let totalXp = 0;
  let questsCompleted = 0;
  let weeksCleared = 0;
  let clearStreak = 0;
  let current: WeekQuests | null = null;

  for (let monday = starts[0]; monday <= thisMonday; monday += 7) {
    const week = evaluateWeek(byDay, monday, starts);
    if (!week) continue;

    totalXp += week.xpEarned;
    questsCompleted += week.quests.filter((q) => q.done).length;

    if (monday === thisMonday) {
      current = week;
      // This week isn't over, so not clearing it yet doesn't end the run.
      if (week.cleared) {
        weeksCleared++;
        clearStreak++;
      }
    } else if (week.cleared) {
      weeksCleared++;
      clearStreak++;
    } else {
      clearStreak = 0;
    }
  }

  return { current, totalXp, questsCompleted, weeksCleared, clearStreak };
}
