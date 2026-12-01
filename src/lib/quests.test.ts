// Run with: npm test
//
// Order XP is never stored: it is recomputed from history on every read.
// These tests pin the rules that would silently change people's XP if they
// drifted: week boundaries, the menu rotation, and each way of counting.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLEAN_PLATE_XP,
  QUEST_XP,
  computeQuestLog,
  msUntilWeekEnds,
  questHistoryStart,
  type QuestData,
  type QuestStanding,
} from "./quests.ts";

// The first season starts on Monday 2026-11-30. Fixture day 0 is that Monday.
const SEASON_START = Date.UTC(2026, 10, 30);

const day = (n: number) =>
  new Date(SEASON_START + n * 86_400_000).toISOString().slice(0, 10);

/** One row per fixture day: 1,000 tokens and $1 unless told otherwise. */
const rows = (days: number[], { tokens = 1000, cost = 1 } = {}) =>
  days.map((n) => ({
    date: day(n),
    totalCost: String(cost),
    inputTokens: tokens,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  }));

const span = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => from + i);

/** Models and tools used on a fixture day. */
const used = (n: number, models: string[], tools: string[] = ["claude-code"]) => ({
  date: day(n),
  models,
  tools,
});

/** Where the user finished the week starting on fixture day `n`. */
const standing = (
  n: number,
  rank: number,
  total: number,
  rivalTotal: number | null,
  climbTotal: number | null = null
): QuestStanding => ({
  weekStart: day(n),
  rank,
  total,
  rival:
    rivalTotal === null
      ? null
      : { username: "dev-rival", rank: rank - 1, total: rivalTotal },
  climb:
    climbTotal === null
      ? null
      : { username: "dev-climb", rank: Math.max(1, rank - 3), total: climbTotal },
});

const data = (partial: Partial<QuestData>): QuestData => ({
  variety: [],
  standings: [],
  ...partial,
});

const quest = (log: ReturnType<typeof computeQuestLog>, id: string) => {
  const found = log.current?.quests.find((q) => q.id === id);
  assert.ok(found, `expected ${id} on this week's menu`);
  return found;
};

// ─── Weeks and menus ────────────────────────────────────────────────────────

test("there is no menu before the first season starts", () => {
  const log = computeQuestLog(rows([-3, -2, -1]), undefined, day(-1));
  assert.equal(log.current, null);
  assert.equal(log.totalXp, 0);
  assert.equal(log.questsCompleted, 0);
});

test("a week runs Monday to Sunday in UTC", () => {
  const monday = computeQuestLog([], undefined, day(0));
  assert.equal(monday.current?.weekStart, "2026-11-30");
  assert.equal(monday.current?.weekEnd, "2026-12-06");
  assert.equal(monday.current?.season, 1);
  assert.equal(monday.current?.week, 1);

  const sunday = computeQuestLog([], undefined, day(6));
  assert.equal(sunday.current?.weekStart, "2026-11-30");

  const nextMonday = computeQuestLog([], undefined, day(7));
  assert.equal(nextMonday.current?.weekStart, "2026-12-07");
  assert.equal(nextMonday.current?.week, 2);
});

test("each week serves a starter, a main and a special", () => {
  for (let week = 0; week < 20; week++) {
    const log = computeQuestLog([], undefined, day(week * 7));
    assert.deepEqual(
      log.current?.quests.map((q) => q.course),
      ["starter", "main", "special"]
    );
    assert.equal(
      log.current?.xpAvailable,
      QUEST_XP.starter + QUEST_XP.main + QUEST_XP.special + CLEAN_PLATE_XP
    );
  }
});

test("the rotation repeats after eight weeks", () => {
  const ids = (week: number) =>
    computeQuestLog([], undefined, day(week * 7)).current?.quests.map((q) => q.id);
  assert.deepEqual(ids(0), ["tasting-flight", "next-in-line", "signature-dish"]);
  assert.deepEqual(ids(8), ids(0));
  assert.notDeepEqual(ids(1), ids(0));
});

test("every menu mixes rivalry with variety and never nests two orders", () => {
  for (let week = 0; week < 8; week++) {
    const quests = computeQuestLog([], undefined, day(week * 7)).current!.quests;
    const kinds = quests.map((q) => q.kind);
    const ids = quests.map((q) => q.id);
    assert.ok(kinds.includes("rivalry"), `week ${week + 1} has a rivalry order`);
    assert.ok(kinds.includes("variety"), `week ${week + 1} has a variety order`);
    // Finishing the bigger of each pair would finish the smaller for free.
    assert.ok(!(ids.includes("tasting-flight") && ids.includes("full-tasting")));
    assert.ok(!(ids.includes("next-in-line") && ids.includes("three-up")));
  }
});

test("no order counts active days", () => {
  // Seven active days and nothing else: streak behaviour earns no order.
  // Last week was just as busy, so nothing personal is beaten either.
  const history = [...rows(span(-28, 0)), ...rows(span(0, 7))];
  const standings = [standing(-7, 5, 7, 7.5)];
  const log = computeQuestLog(history, data({ standings }), day(6));
  assert.equal(log.current?.xpEarned, 0);
});

// ─── Variety ────────────────────────────────────────────────────────────────

test("tasting flight counts distinct models across the week", () => {
  const two = computeQuestLog(
    [],
    data({ variety: [used(0, ["Sonnet 4"]), used(1, ["Sonnet 4", "Haiku 4"])] }),
    day(1)
  );
  assert.equal(quest(two, "tasting-flight").value, 2);
  assert.equal(quest(two, "tasting-flight").done, false);
  assert.equal(quest(two, "tasting-flight").percent, 66);

  const three = computeQuestLog(
    [],
    data({
      variety: [used(0, ["Sonnet 4"]), used(1, ["Haiku 4"]), used(3, ["Opus 4"])],
    }),
    day(3)
  );
  assert.equal(quest(three, "tasting-flight").done, true);
});

test("models used outside the week don't count towards it", () => {
  const log = computeQuestLog(
    [],
    data({
      variety: [used(-1, ["Opus 4", "Haiku 4"]), used(0, ["Sonnet 4"]), used(7, ["GPT-5"])],
    }),
    day(6)
  );
  assert.equal(quest(log, "tasting-flight").value, 1);
});

test("guest kitchen needs two different tools", () => {
  // Week 2 (days 7..13) serves guest-kitchen.
  const one = computeQuestLog(
    [],
    data({ variety: [used(7, ["Sonnet 4"]), used(8, ["Sonnet 4"])] }),
    day(8)
  );
  assert.equal(quest(one, "guest-kitchen").value, 1);
  assert.equal(quest(one, "guest-kitchen").done, false);

  const two = computeQuestLog(
    [],
    data({
      variety: [used(7, ["Sonnet 4"]), used(9, ["GPT-5"], ["codex"])],
    }),
    day(9)
  );
  assert.equal(quest(two, "guest-kitchen").done, true);
});

test("off the menu needs a model unused in the four weeks before", () => {
  // Week 3 (days 14..20) serves off-menu.
  const history = [used(-10, ["Opus 4"]), used(2, ["Sonnet 4"]), used(9, ["Haiku 4"])];

  const same = computeQuestLog(
    [],
    data({ variety: [...history, used(14, ["Sonnet 4", "Haiku 4"])] }),
    day(14)
  );
  assert.equal(quest(same, "off-menu").done, false);

  // Opus was last used 24 days before this week: still recent.
  const recent = computeQuestLog(
    [],
    data({ variety: [...history, used(15, ["Opus 4"])] }),
    day(15)
  );
  assert.equal(quest(recent, "off-menu").done, false);

  const fresh = computeQuestLog(
    [],
    data({ variety: [...history, used(15, ["GPT-5"])] }),
    day(15)
  );
  assert.equal(quest(fresh, "off-menu").done, true);
});

// ─── Personal ───────────────────────────────────────────────────────────────

test("signature dish needs a new four-week best day", () => {
  // Week 1 serves signature-dish. Best recent day: 5,000 tokens.
  const history = [
    ...rows([-20], { tokens: 5000 }),
    ...rows([-3, -2], { tokens: 2000 }),
  ];
  const tie = computeQuestLog([...history, ...rows([0], { tokens: 5000 })], undefined, day(0));
  assert.equal(quest(tie, "signature-dish").target, 5000);
  assert.equal(quest(tie, "signature-dish").done, false);
  assert.equal(quest(tie, "signature-dish").percent, 99);

  const best = computeQuestLog([...history, ...rows([1], { tokens: 5001 })], undefined, day(1));
  assert.equal(quest(best, "signature-dish").done, true);
});

// ─── Rivalry ────────────────────────────────────────────────────────────────

test("next in line aims at what the person above spent last week", () => {
  // Last week: finished 4th on $20, with $30 one place above.
  const standings = [standing(-7, 4, 20, 30)];
  const last = rows(span(-7, -2), { cost: 4 });

  const short = computeQuestLog(
    [...last, ...rows([0, 1, 2], { cost: 10 })],
    data({ standings }),
    day(2)
  );
  const order = quest(short, "next-in-line");
  assert.equal(order.unit, "cost");
  assert.equal(order.target, 30);
  assert.equal(order.value, 30);
  // Matching the rival isn't passing them.
  assert.equal(order.done, false);
  assert.deepEqual(order.rival, { mode: "rival", username: "dev-rival", rank: 3 });

  const passed = computeQuestLog(
    [...last, ...rows([0, 1, 2, 3], { cost: 10 })],
    data({ standings }),
    day(3)
  );
  assert.equal(quest(passed, "next-in-line").done, true);
});

test("first bite needs one day above the rival's average day", () => {
  // Week 2 serves first-bite. Rival spent $70 last week: $10 a day.
  const standings = [standing(0, 4, 20, 70)];
  const last = rows(span(0, 5), { cost: 4 });

  const under = computeQuestLog(
    [...last, ...rows([7, 8], { cost: 10 })],
    data({ standings }),
    day(8)
  );
  assert.equal(quest(under, "first-bite").target, 10);
  assert.equal(quest(under, "first-bite").done, false);

  const over = computeQuestLog(
    [...last, ...rows([7], { cost: 10.5 })],
    data({ standings }),
    day(7)
  );
  assert.equal(quest(over, "first-bite").done, true);
});

test("three up aims three places higher, or one when that isn't recorded", () => {
  // Week 2 serves three-up.
  const last = rows(span(0, 5), { cost: 4 });
  const week = rows([7, 8, 9, 10], { cost: 10 });

  const climb = computeQuestLog(
    [...last, ...week],
    data({ standings: [standing(0, 6, 20, 30, 55)] }),
    day(10)
  );
  assert.equal(quest(climb, "three-up").target, 55);
  assert.equal(quest(climb, "three-up").rival?.username, "dev-climb");
  assert.equal(quest(climb, "three-up").done, false);

  // A recap from before the three-up opponent was recorded.
  const fallback = computeQuestLog(
    [...last, ...week],
    data({ standings: [standing(0, 6, 20, 30)] }),
    day(10)
  );
  assert.equal(quest(fallback, "three-up").target, 30);
  assert.equal(quest(fallback, "three-up").rival?.username, "dev-rival");
  assert.equal(quest(fallback, "three-up").done, true);
});

test("whoever topped last week has to beat their own week", () => {
  const standings = [standing(-7, 1, 80, null)];
  const log = computeQuestLog(
    [...rows(span(-7, 0), { cost: 80 / 7 }), ...rows([0], { cost: 50 })],
    data({ standings }),
    day(0)
  );
  const order = quest(log, "next-in-line");
  assert.equal(order.rival?.mode, "self");
  assert.equal(order.target, 80);
  assert.equal(order.done, false);
});

test("someone who wasn't on last week's board only has to get on this one", () => {
  const idle = computeQuestLog([], undefined, day(2));
  assert.equal(quest(idle, "next-in-line").rival?.mode, "unranked");
  assert.equal(quest(idle, "next-in-line").done, false);

  const active = computeQuestLog(rows([2], { cost: 0.4 }), undefined, day(2));
  assert.equal(quest(active, "next-in-line").done, true);

  // A recap exists but records a week with no spend: same thing.
  const zero = computeQuestLog(
    rows([2], { cost: 0.4 }),
    data({ standings: [standing(-7, 40, 0, 0)] }),
    day(2)
  );
  assert.equal(quest(zero, "next-in-line").rival?.mode, "unranked");
  assert.equal(quest(zero, "next-in-line").done, true);
});

test("standings that aren't in yet leave the order pending on Monday", () => {
  // Active last week, but no recap for it yet.
  const last = rows(span(-7, -2), { cost: 4 });

  const monday = computeQuestLog(
    [...last, ...rows([0], { cost: 500 })],
    undefined,
    day(0)
  );
  assert.equal(quest(monday, "next-in-line").rival?.mode, "pending");
  assert.equal(quest(monday, "next-in-line").done, false);
  assert.equal(quest(monday, "next-in-line").percent, 0);

  // By Tuesday they aren't coming: fall back to the user's own week ($20).
  const tuesday = computeQuestLog(
    [...last, ...rows([0], { cost: 500 })],
    undefined,
    day(1)
  );
  assert.equal(quest(tuesday, "next-in-line").rival?.mode, "self");
  assert.equal(quest(tuesday, "next-in-line").target, 20);
  assert.equal(quest(tuesday, "next-in-line").done, true);
});

test("a rival's activity this week never moves the target", () => {
  // The target is last week's number. Nothing about this week's board is an
  // input, so an order that is done cannot come undone.
  const standings = [standing(-7, 4, 20, 30)];
  const mine = [...rows(span(-7, -2), { cost: 4 }), ...rows([0, 1], { cost: 16 })];
  const early = computeQuestLog(mine, data({ standings }), day(1));
  const late = computeQuestLog(mine, data({ standings }), day(6));
  assert.equal(quest(early, "next-in-line").done, true);
  assert.deepEqual(quest(late, "next-in-line"), quest(early, "next-in-line"));
});

// ─── Totals ─────────────────────────────────────────────────────────────────

test("clearing all three pays the clean-plate bonus", () => {
  // Menu 1: 3 models, out-spend the person above, new four-week best day.
  const log = computeQuestLog(
    [...rows(span(-7, -2), { cost: 4 }), ...rows([0], { tokens: 9000, cost: 31 })],
    data({
      variety: [used(0, ["Sonnet 4", "Haiku 4", "Opus 4"])],
      standings: [standing(-7, 4, 20, 30)],
    }),
    day(0)
  );
  assert.equal(log.current?.cleared, true);
  assert.equal(
    log.current?.xpEarned,
    QUEST_XP.starter + QUEST_XP.main + QUEST_XP.special + CLEAN_PLATE_XP
  );
  assert.equal(log.weeksCleared, 1);
  assert.equal(log.clearStreak, 1);
});

test("XP accumulates across weeks and a missed week ends the clear streak", () => {
  // Week 1 cleared. Week 2 idle. Week 3 (tasting-flight, off-menu, three-up):
  // three models, none of them new.
  const week1 = {
    rows: [...rows(span(-7, -2), { cost: 4 }), ...rows([0], { tokens: 9000, cost: 31 })],
    variety: [used(0, ["Sonnet 4", "Haiku 4", "Opus 4"])],
    standings: [standing(-7, 4, 20, 30)],
  };
  const log = computeQuestLog(
    [...week1.rows, ...rows([14], { cost: 0.1 })],
    data({
      variety: [...week1.variety, used(14, ["Sonnet 4", "Haiku 4", "Opus 4"])],
      standings: [...week1.standings, standing(0, 2, 31, 90), standing(7, 60, 0, 0)],
    }),
    day(15)
  );

  const cleared =
    QUEST_XP.starter + QUEST_XP.main + QUEST_XP.special + CLEAN_PLATE_XP;
  // Week 3: the flight, plus three-up for free (idle last week: unranked).
  assert.equal(log.totalXp, cleared + QUEST_XP.starter + QUEST_XP.special);
  assert.equal(log.questsCompleted, 5);
  assert.equal(log.weeksCleared, 1);
  assert.equal(log.clearStreak, 0);
});

test("an unfinished current week doesn't end the clear streak", () => {
  const log = computeQuestLog(
    [...rows(span(-7, -2), { cost: 4 }), ...rows([0], { tokens: 9000, cost: 31 })],
    data({
      variety: [used(0, ["Sonnet 4", "Haiku 4", "Opus 4"])],
      standings: [standing(-7, 4, 20, 30)],
    }),
    day(7)
  );
  assert.equal(log.current?.cleared, false);
  assert.equal(log.clearStreak, 1);
});

// ─── Dates ──────────────────────────────────────────────────────────────────

test("a live-from override moves the first season, snapped to its Monday", () => {
  // 2026-11-18 is a Wednesday; the season then starts Monday 2026-11-16.
  const log = computeQuestLog(
    [],
    data({ variety: [used(-14, ["Sonnet 4", "Haiku 4", "Opus 4"])] }),
    day(-10),
    "2026-11-18"
  );
  assert.equal(log.current?.weekStart, "2026-11-16");
  assert.equal(log.current?.week, 1);
  assert.equal(quest(log, "tasting-flight").done, true);
});

test("readers fetch history from four weeks before the first season", () => {
  assert.equal(questHistoryStart(), "2026-11-02");
  assert.equal(questHistoryStart("2026-11-18"), "2026-10-19");
});

test("the menu changes at midnight UTC on Monday", () => {
  const sundayNoon = SEASON_START + 6 * 86_400_000 + 12 * 3_600_000;
  assert.equal(msUntilWeekEnds(sundayNoon), 12 * 3_600_000);
  assert.equal(msUntilWeekEnds(SEASON_START), 7 * 86_400_000);
});
