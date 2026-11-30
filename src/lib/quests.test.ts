// Run with: npm test
//
// Order XP is never stored: it is recomputed from daily rows on every read.
// These tests pin the rules that would silently change people's XP if they
// drifted: week boundaries, the menu rotation, and each way of counting.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLEAN_PLATE_XP,
  QUEST_XP,
  computeQuestLog,
  msUntilWeekEnds,
} from "./quests.ts";

// The first season starts on Monday 2026-11-30. Fixture day 0 is that Monday.
const SEASON_START = Date.UTC(2026, 10, 30);

const day = (n: number) =>
  new Date(SEASON_START + n * 86_400_000).toISOString().slice(0, 10);

/** One row per fixture day, with the given tokens (default 1,000). */
const rows = (days: number[], tokens = 1000) =>
  days.map((n) => ({
    date: day(n),
    inputTokens: tokens,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  }));

const span = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => from + i);

const quest = (log: ReturnType<typeof computeQuestLog>, id: string) => {
  const found = log.current?.quests.find((q) => q.id === id);
  assert.ok(found, `expected ${id} on this week's menu`);
  return found;
};

test("there is no menu before the first season starts", () => {
  const log = computeQuestLog(rows([-3, -2, -1]), day(-1));
  assert.equal(log.current, null);
  assert.equal(log.totalXp, 0);
  assert.equal(log.questsCompleted, 0);
});

test("a week runs Monday to Sunday in UTC", () => {
  const monday = computeQuestLog([], day(0));
  assert.equal(monday.current?.weekStart, "2026-11-30");
  assert.equal(monday.current?.weekEnd, "2026-12-06");
  assert.equal(monday.current?.season, 1);
  assert.equal(monday.current?.week, 1);

  const sunday = computeQuestLog([], day(6));
  assert.equal(sunday.current?.weekStart, "2026-11-30");

  const nextMonday = computeQuestLog([], day(7));
  assert.equal(nextMonday.current?.weekStart, "2026-12-07");
  assert.equal(nextMonday.current?.week, 2);
});

test("each week serves a starter, a main and a special", () => {
  for (let week = 0; week < 20; week++) {
    const log = computeQuestLog([], day(week * 7));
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
    computeQuestLog([], day(week * 7)).current?.quests.map((q) => q.id);
  assert.deepEqual(ids(0), ["mise-en-place", "turn-up-the-heat", "rolling-boil"]);
  assert.deepEqual(ids(8), ids(0));
  assert.notDeepEqual(ids(1), ids(0));
});

test("active days: three days finishes mise en place", () => {
  const two = computeQuestLog(rows([0, 2]), day(2));
  assert.equal(quest(two, "mise-en-place").value, 2);
  assert.equal(quest(two, "mise-en-place").done, false);
  assert.equal(quest(two, "mise-en-place").percent, 66);

  // A heavy week before keeps this week's "beat last week" main out of reach,
  // so the starter is the only order that lands.
  const three = computeQuestLog(
    [...rows([-3], 1_000_000), ...rows([0, 2, 4])],
    day(4)
  );
  assert.equal(quest(three, "mise-en-place").done, true);
  assert.equal(three.totalXp, QUEST_XP.starter);
  assert.equal(three.questsCompleted, 1);
});

test("days outside the week don't count towards it", () => {
  // Sunday before and Monday after the first week.
  const log = computeQuestLog(rows([-1, 0, 7]), day(6));
  assert.equal(quest(log, "mise-en-place").value, 1);
});

test("longest run counts consecutive days inside the week only", () => {
  // Active Sat/Sun of the week before, then Mon-Fri: the run restarts Monday.
  const log = computeQuestLog(rows([-2, -1, 0, 1, 2, 3, 4]), day(4));
  assert.equal(quest(log, "rolling-boil").value, 5);
  assert.equal(quest(log, "rolling-boil").done, false);

  const six = computeQuestLog(rows(span(0, 6)), day(5));
  assert.equal(quest(six, "rolling-boil").done, true);
});

test("beating last week needs strictly more tokens", () => {
  // Last week (days -7..-1): 3,000 tokens. Menu 1 asks to beat it.
  const lastWeek = rows([-7, -6, -5]);
  const tie = computeQuestLog([...lastWeek, ...rows([0, 1, 2])], day(2));
  assert.equal(quest(tie, "turn-up-the-heat").target, 3001);
  assert.equal(quest(tie, "turn-up-the-heat").done, false);

  const beat = computeQuestLog([...lastWeek, ...rows([0, 1, 2, 3])], day(3));
  assert.equal(quest(beat, "turn-up-the-heat").value, 4000);
  assert.equal(quest(beat, "turn-up-the-heat").done, true);
});

test("a quiet last week still asks for something", () => {
  const idle = computeQuestLog([], day(0));
  assert.equal(quest(idle, "turn-up-the-heat").target, 1);
  assert.equal(quest(idle, "turn-up-the-heat").done, false);

  const active = computeQuestLog(rows([0]), day(0));
  assert.equal(quest(active, "turn-up-the-heat").done, true);
});

test("weekend shift counts Saturday and Sunday", () => {
  // Week 2 (days 7..13) serves weekend-shift; Saturday is day 12.
  const weekday = computeQuestLog(rows([7, 8, 9]), day(13));
  assert.equal(quest(weekday, "weekend-shift").done, false);

  const saturday = computeQuestLog(rows([12]), day(13));
  assert.equal(quest(saturday, "weekend-shift").done, true);
});

test("days above usual compare against the four weeks before", () => {
  // Week 2 serves rush-hour: 3 days above the usual pace.
  // Usual pace: 1,000 tokens a day through week 1.
  const history = rows(span(0, 7), 1000);
  const same = computeQuestLog([...history, ...rows([7, 8, 9], 1000)], day(9));
  assert.equal(quest(same, "rush-hour").value, 0);

  const above = computeQuestLog([...history, ...rows([7, 8, 9], 1500)], day(9));
  assert.equal(quest(above, "rush-hour").value, 3);
  assert.equal(quest(above, "rush-hour").done, true);
});

test("with no history, any active day is above usual", () => {
  const log = computeQuestLog(rows([7, 8, 9], 10), day(9));
  assert.equal(quest(log, "rush-hour").done, true);
});

test("signature dish needs a new four-week best day", () => {
  // Week 3 (days 14..20) serves signature-dish. Best recent day: 5,000.
  const history = [...rows([3], 5000), ...rows([8, 9], 2000)];
  const short = computeQuestLog([...history, ...rows([14], 5000)], day(14));
  assert.equal(quest(short, "signature-dish").target, 5001);
  assert.equal(quest(short, "signature-dish").done, false);

  const best = computeQuestLog([...history, ...rows([15], 5001)], day(15));
  assert.equal(quest(best, "signature-dish").done, true);
});

test("clearing all three pays the clean-plate bonus", () => {
  // Menu 1: 3 active days, beat last week (empty), 6 days in a row.
  const log = computeQuestLog(rows(span(0, 6)), day(5));
  assert.equal(log.current?.cleared, true);
  assert.equal(
    log.current?.xpEarned,
    QUEST_XP.starter + QUEST_XP.main + QUEST_XP.special + CLEAN_PLATE_XP
  );
  assert.equal(log.weeksCleared, 1);
  assert.equal(log.clearStreak, 1);
});

test("XP accumulates across weeks and a missed week ends the clear streak", () => {
  // Week 1 cleared (6 in a row). Week 2 idle. Week 3: two days, back-to-back.
  const history = [...rows(span(0, 6)), ...rows([14, 15])];
  const log = computeQuestLog(history, day(15));

  const week1 =
    QUEST_XP.starter + QUEST_XP.main + QUEST_XP.special + CLEAN_PLATE_XP;
  assert.equal(log.totalXp, week1 + QUEST_XP.starter);
  assert.equal(log.questsCompleted, 4);
  assert.equal(log.weeksCleared, 1);
  assert.equal(log.clearStreak, 0);
});

test("an unfinished current week doesn't end the clear streak", () => {
  const log = computeQuestLog(rows(span(0, 6)), day(7));
  assert.equal(log.current?.cleared, false);
  assert.equal(log.clearStreak, 1);
});

test("a live-from override moves the first season, snapped to its Monday", () => {
  // 2026-11-18 is a Wednesday; the season then starts Monday 2026-11-16.
  const log = computeQuestLog(rows([-14, -13, -12]), day(-10), "2026-11-18");
  assert.equal(log.current?.weekStart, "2026-11-16");
  assert.equal(log.current?.week, 1);
  assert.equal(quest(log, "mise-en-place").done, true);
});

test("the menu changes at midnight UTC on Monday", () => {
  const sundayNoon = SEASON_START + 6 * 86_400_000 + 12 * 3_600_000;
  assert.equal(msUntilWeekEnds(sundayNoon), 12 * 3_600_000);
  assert.equal(msUntilWeekEnds(SEASON_START), 7 * 86_400_000);
});
