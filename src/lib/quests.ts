// ─── Weekly orders (quests) ─────────────────────────────────────────────────
// Every week (Monday to Sunday, UTC) the kitchen puts up a menu of three
// orders: a starter, a main and a chef's special. Everyone gets the same menu.
// Finishing an order pays XP, and clearing all three pays a bonus.
//
// Orders ask for things nothing else on the site rewards. Showing up every day
// is what streaks are for, so no order counts active days. There are three
// kinds instead:
//
//   variety   use more models or tools than you usually do
//   rivalry   out-spend the person who finished just above you last week
//   personal  beat your own recent best
//
// Nothing here is stored. A week's menu is a pure function of its date, and an
// order's progress is a pure function of the user's daily rows plus two things
// that are already on record: which models and tools they used each day, and
// last week's final standings from their weekly recap. So order XP can be
// recomputed from history at any time. That is also the constraint: changing
// what a past week asked for changes XP people already have. To change the
// rotation, add a season; never edit one that has started.
//
// Every target is fixed when the week starts. A rivalry order aims at what the
// rival did *last* week, not at what they are doing now, so progress only ever
// goes up and an order that is done stays done.

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ─── Types ──────────────────────────────────────────────────────────────────

export type QuestCourse = "starter" | "main" | "special";
export type QuestKind = "variety" | "rivalry" | "personal";

export type QuestId =
  | "tasting-flight"
  | "first-bite"
  | "next-in-line"
  | "guest-kitchen"
  | "off-menu"
  | "signature-dish"
  | "three-up"
  | "full-tasting";

/** How an order's progress is counted, which is also how it is displayed. */
export type QuestUnit = "models" | "newModels" | "tools" | "tokens" | "cost";

type QuestMetric =
  /** Distinct models used in the week. */
  | "modelsUsed"
  /** Models used this week that weren't used in the four weeks before. */
  | "newModels"
  /** Distinct tools used in the week. */
  | "toolsUsed"
  /** Best single day this week (tokens), against the best of the 4 weeks before. */
  | "bestDayVsRecent"
  /** Best single day this week (cost), against the rival's average day last week. */
  | "dayVsRival"
  /** Cost this week, against the total of whoever finished one place above. */
  | "weekVsRival"
  /** Cost this week, against the total of whoever finished three places above. */
  | "weekVsClimb";

interface QuestDefinition {
  id: QuestId;
  course: QuestCourse;
  kind: QuestKind;
  metric: QuestMetric;
  /** Fixed target. Relative metrics derive theirs from history or standings. */
  target?: number;
}

/**
 * Who a rivalry order is aimed at.
 *
 *   rival     someone who finished above the user last week
 *   self      the user topped last week (or the standings never arrived), so
 *             the number to beat is their own
 *   unranked  the user wasn't on last week's board; any usage gets them on
 *   pending   it's Monday and last week's standings aren't in yet
 */
export interface QuestRival {
  mode: "rival" | "self" | "unranked" | "pending";
  /** Null when the rival has no public name. Always null outside "rival". */
  username: string | null;
  /** Where the rival finished last week. Null outside "rival". */
  rank: number | null;
}

export interface QuestProgress {
  id: QuestId;
  course: QuestCourse;
  kind: QuestKind;
  unit: QuestUnit;
  xp: number;
  value: number;
  target: number;
  done: boolean;
  /** 0 to 100, for progress bars. */
  percent: number;
  /** Set on rivalry orders only. */
  rival: QuestRival | null;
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

// ─── Inputs ─────────────────────────────────────────────────────────────────

export interface QuestDailyRow {
  date: string | null;
  totalCost: string | number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cacheCreationTokens: number | null;
  cacheReadTokens: number | null;
}

/** The models and tools a user touched on one day, already de-duplicated. */
export interface QuestVarietyDay {
  date: string;
  models: string[];
  tools: string[];
}

/** Someone who finished above the user, and what they spent that week. */
export interface QuestOpponent {
  /** Null when they have no public name (or no longer have a profile). */
  username: string | null;
  rank: number;
  total: number;
}

/** Where a user finished one week, as their weekly recap recorded it. */
export interface QuestStanding {
  /** Monday of the week the standing describes ("YYYY-MM-DD", UTC). */
  weekStart: string;
  rank: number;
  /** What the user spent that week. */
  total: number;
  /** Whoever finished one place above. Null at the top of the board. */
  rival: QuestOpponent | null;
  /** Whoever finished three places above (or first, if closer than that).
   *  Null at the top, and on recaps from before this was recorded. */
  climb: QuestOpponent | null;
}

/** What orders need beyond the daily rows. See src/lib/db/quests.ts. */
export interface QuestData {
  variety: QuestVarietyDay[];
  standings: QuestStanding[];
}

const NO_DATA: QuestData = { variety: [], standings: [] };

// ─── Rules ──────────────────────────────────────────────────────────────────

export const QUEST_XP: Record<QuestCourse, number> = {
  starter: 2,
  main: 4,
  special: 6,
};

/** Bonus for finishing all three orders in a week. */
export const CLEAN_PLATE_XP = 3;

/** Days of history before a week that count as "recent". */
const BASELINE_DAYS = 28;

const QUESTS: Record<QuestId, QuestDefinition> = {
  // Starters
  "tasting-flight": { id: "tasting-flight", course: "starter", kind: "variety", metric: "modelsUsed", target: 3 },
  "first-bite": { id: "first-bite", course: "starter", kind: "rivalry", metric: "dayVsRival" },
  // Mains
  "next-in-line": { id: "next-in-line", course: "main", kind: "rivalry", metric: "weekVsRival" },
  "guest-kitchen": { id: "guest-kitchen", course: "main", kind: "variety", metric: "toolsUsed", target: 2 },
  "off-menu": { id: "off-menu", course: "main", kind: "variety", metric: "newModels", target: 1 },
  // Chef's specials
  "signature-dish": { id: "signature-dish", course: "special", kind: "personal", metric: "bestDayVsRecent" },
  "three-up": { id: "three-up", course: "special", kind: "rivalry", metric: "weekVsClimb" },
  "full-tasting": { id: "full-tasting", course: "special", kind: "variety", metric: "modelsUsed", target: 5 },
};

type Menu = readonly [starter: QuestId, main: QuestId, special: QuestId];

interface Season {
  /** First Monday of the season ("YYYY-MM-DD", UTC). */
  start: string;
  /** Menus in rotation; week N of the season serves menus[(N - 1) % length]. */
  menus: readonly Menu[];
}

/**
 * Seasons, oldest first. Every menu has at least one rivalry order and one
 * variety order, and never two orders where finishing one finishes the other
 * (the two model counts, or the two weekly-total rivalries).
 *
 * Append a season to change the rotation. Editing a started season rewrites
 * the XP of everyone who played it.
 */
const SEASONS: readonly Season[] = [
  {
    start: "2026-11-30",
    menus: [
      ["tasting-flight", "next-in-line", "signature-dish"],
      ["first-bite", "guest-kitchen", "three-up"],
      ["tasting-flight", "off-menu", "three-up"],
      ["first-bite", "next-in-line", "full-tasting"],
      ["tasting-flight", "guest-kitchen", "three-up"],
      ["first-bite", "off-menu", "signature-dish"],
      ["first-bite", "guest-kitchen", "full-tasting"],
      ["first-bite", "off-menu", "three-up"],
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

/**
 * The earliest day any order can look at ("YYYY-MM-DD"): the first season's
 * start, less the lookback. Readers fetch variety and standings from here on.
 */
export function questHistoryStart(liveFrom?: string): string {
  return toIsoDate(seasonStarts(liveFrom)[0] - BASELINE_DAYS);
}

/** Milliseconds from `now` until the current week's menu is replaced. */
export function msUntilWeekEnds(now: number = Date.now()): number {
  const nextMonday = mondayOf(Math.floor(now / MS_PER_DAY)) + 7;
  return nextMonday * MS_PER_DAY - now;
}

// ─── Evaluation ─────────────────────────────────────────────────────────────

/** Everything an order can read, indexed by day number. */
interface History {
  tokens: Map<number, number>;
  cost: Map<number, number>;
  models: Map<number, Set<string>>;
  tools: Map<number, Set<string>>;
  /** Standings keyed by the Monday of the week they describe. */
  standings: Map<number, QuestStanding>;
  today: number;
}

function validDay(iso: string | null | undefined): number | null {
  if (!iso || !ISO_DATE_RE.test(iso)) return null;
  const day = toDayNumber(iso);
  return Number.isFinite(day) ? day : null;
}

function indexHistory(
  rows: QuestDailyRow[],
  data: QuestData,
  today: number
): History {
  const tokens = new Map<number, number>();
  const cost = new Map<number, number>();
  for (const row of rows) {
    const day = validDay(row.date);
    if (day === null) continue;
    const t =
      Number(row.inputTokens ?? 0) +
      Number(row.outputTokens ?? 0) +
      Number(row.cacheCreationTokens ?? 0) +
      Number(row.cacheReadTokens ?? 0);
    tokens.set(day, (tokens.get(day) ?? 0) + t);
    const c = Number(row.totalCost ?? 0);
    cost.set(day, (cost.get(day) ?? 0) + (Number.isFinite(c) ? c : 0));
  }

  const models = new Map<number, Set<string>>();
  const tools = new Map<number, Set<string>>();
  for (const entry of data.variety) {
    const day = validDay(entry.date);
    if (day === null) continue;
    models.set(day, new Set([...(models.get(day) ?? []), ...entry.models]));
    tools.set(day, new Set([...(tools.get(day) ?? []), ...entry.tools]));
  }

  const standings = new Map<number, QuestStanding>();
  for (const standing of data.standings) {
    const day = validDay(standing.weekStart);
    if (day !== null) standings.set(day, standing);
  }

  return { tokens, cost, models, tools, standings, today };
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

function unionRange(
  byDay: Map<number, Set<string>>,
  from: number,
  to: number
): Set<string> {
  const all = new Set<string>();
  for (let d = from; d <= to; d++) {
    for (const item of byDay.get(d) ?? []) all.add(item);
  }
  return all;
}

/**
 * The number a rivalry order has to beat this week, and whose it is. Every
 * branch returns a target that is fixed for the week and can be reached.
 */
function rivalTarget(
  metric: "dayVsRival" | "weekVsRival" | "weekVsClimb",
  history: History,
  monday: number
): { total: number | null; rival: QuestRival } {
  const none = { username: null, rank: null };
  const standing = history.standings.get(monday - 7);
  const ownLastWeek = sumRange(history.cost, monday - 7, monday - 1);

  if (!standing) {
    if (ownLastWeek <= 0) {
      return { total: 0, rival: { mode: "unranked", ...none } };
    }
    // Active last week but no standings. The recap job runs on Monday
    // morning, so on Monday that just means "not yet". After that it isn't
    // coming, and the order falls back to the user's own week rather than
    // staying out of reach.
    if (history.today <= monday) {
      return { total: null, rival: { mode: "pending", ...none } };
    }
    return { total: ownLastWeek, rival: { mode: "self", ...none } };
  }

  if (standing.total <= 0) {
    return { total: 0, rival: { mode: "unranked", ...none } };
  }

  // Recaps from before the three-up opponent was recorded have no `climb`;
  // those weeks aim at the person directly above instead.
  const opponent =
    metric === "weekVsClimb" ? (standing.climb ?? standing.rival) : standing.rival;
  if (!opponent || opponent.total <= 0) {
    return { total: standing.total, rival: { mode: "self", ...none } };
  }
  return {
    total: opponent.total,
    rival: { mode: "rival", username: opponent.username, rank: opponent.rank },
  };
}

interface Measure {
  value: number;
  /** Null while a rivalry order is waiting on last week's standings. */
  target: number | null;
  unit: QuestUnit;
  /** True when the value has to exceed the target, not just reach it. */
  beat: boolean;
  rival: QuestRival | null;
}

function measure(
  def: QuestDefinition,
  history: History,
  monday: number
): Measure {
  const sunday = monday + 6;

  switch (def.metric) {
    case "modelsUsed":
      return {
        value: unionRange(history.models, monday, sunday).size,
        target: def.target!,
        unit: "models",
        beat: false,
        rival: null,
      };
    case "toolsUsed":
      return {
        value: unionRange(history.tools, monday, sunday).size,
        target: def.target!,
        unit: "tools",
        beat: false,
        rival: null,
      };
    case "newModels": {
      // With no recent history every model is new: a newcomer's first week
      // gets this one on the house.
      const recent = unionRange(history.models, monday - BASELINE_DAYS, monday - 1);
      let value = 0;
      for (const model of unionRange(history.models, monday, sunday)) {
        if (!recent.has(model)) value++;
      }
      return { value, target: def.target!, unit: "newModels", beat: false, rival: null };
    }
    case "bestDayVsRecent":
      return {
        value: maxRange(history.tokens, monday, sunday),
        target: maxRange(history.tokens, monday - BASELINE_DAYS, monday - 1),
        unit: "tokens",
        beat: true,
        rival: null,
      };
    case "dayVsRival": {
      const { total, rival } = rivalTarget(def.metric, history, monday);
      return {
        value: maxRange(history.cost, monday, sunday),
        target: total === null ? null : total / 7,
        unit: "cost",
        beat: true,
        rival,
      };
    }
    case "weekVsRival":
    case "weekVsClimb": {
      const { total, rival } = rivalTarget(def.metric, history, monday);
      return {
        value: sumRange(history.cost, monday, sunday),
        target: total,
        unit: "cost",
        beat: true,
        rival,
      };
    }
  }
}

function evaluateWeek(
  history: History,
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
    const { value, target, unit, beat, rival } = measure(def, history, monday);
    const done =
      target !== null && (beat ? value > target : value >= target);
    const percent = done
      ? 100
      : target === null || target <= 0
        ? 0
        : Math.max(0, Math.min(99, Math.floor((value / target) * 100)));
    return {
      id,
      course: def.course,
      kind: def.kind,
      unit,
      xp: QUEST_XP[def.course],
      value,
      target: target ?? 0,
      done,
      percent,
      rival,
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
  data: QuestData = NO_DATA,
  today: string = new Date().toISOString().slice(0, 10),
  liveFrom?: string
): QuestLog {
  const starts = seasonStarts(liveFrom);
  const todayDay = toDayNumber(today);
  const history = indexHistory(dailyRows, data, todayDay);
  const thisMonday = mondayOf(todayDay);

  let totalXp = 0;
  let questsCompleted = 0;
  let weeksCleared = 0;
  let clearStreak = 0;
  let current: WeekQuests | null = null;

  for (let monday = starts[0]; monday <= thisMonday; monday += 7) {
    const week = evaluateWeek(history, monday, starts);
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
