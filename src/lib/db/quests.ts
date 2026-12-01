import "server-only";

import { db, executeRows } from "@/lib/db";
import { dailyAggregates } from "@/lib/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";
import { friendlyModelName } from "@/lib/models";
import { toolFamily } from "@/lib/tools";
import {
  questHistoryStart,
  type QuestData,
  type QuestOpponent,
  type QuestStanding,
  type QuestVarietyDay,
} from "@/lib/quests";

// What weekly orders read beyond the daily usage rows: which models and tools
// a user touched each day, and where they finished each week. Both come from
// data that already exists (the synced rows and the weekly recaps); nothing is
// written for orders. See src/lib/quests.ts for how it is used.

interface StandingRow {
  period_start: string;
  rank: number | null;
  total: number | null;
  rival_username: string | null;
  rival_rank: number | null;
  rival_gap: number | null;
  rival_public: boolean;
  climb_username: string | null;
  climb_rank: number | null;
  climb_gap: number | null;
  climb_public: boolean;
}

/**
 * A recap stores an opponent as a name, a rank and how far ahead they were.
 * The name is only passed on if that person still has a public profile.
 */
function opponent(
  total: number,
  rank: number | null,
  gap: number | null,
  username: string | null,
  isPublic: boolean
): QuestOpponent | null {
  if (rank === null || gap === null) return null;
  return {
    username: isPublic ? username : null,
    rank: Number(rank),
    total: total + Number(gap),
  };
}

/**
 * Models and tools per day, and weekly standings, from four weeks before the
 * first season of orders. Model ids are folded to their display names and
 * tool variants to their family, so two spellings of one thing count once.
 */
export async function getUserQuestData(userId: string): Promise<QuestData> {
  // One cutoff serves both reads: a recap sets the targets for the week after
  // the one it describes, and the lookback reaches further back than that.
  const since = questHistoryStart();
  const [usage, standingRows] = await Promise.all([
    db
      .select({
        date: dailyAggregates.date,
        source: dailyAggregates.source,
        modelsUsed: dailyAggregates.modelsUsed,
      })
      .from(dailyAggregates)
      .where(
        and(eq(dailyAggregates.userId, userId), gte(dailyAggregates.date, since))
      ),
    executeRows<StandingRow>(sql`
      SELECT
        r.period_start,
        (r.data->>'rank')::int AS rank,
        (r.data->>'totalCost')::float8 AS total,
        r.data->>'rivalUsername' AS rival_username,
        (r.data->>'rivalRank')::int AS rival_rank,
        (r.data->>'rivalGap')::float8 AS rival_gap,
        EXISTS (
          SELECT 1 FROM users u
          WHERE u.github_username = r.data->>'rivalUsername' AND u.banned_at IS NULL
        ) AS rival_public,
        r.data->>'climbUsername' AS climb_username,
        (r.data->>'climbRank')::int AS climb_rank,
        (r.data->>'climbGap')::float8 AS climb_gap,
        EXISTS (
          SELECT 1 FROM users u
          WHERE u.github_username = r.data->>'climbUsername' AND u.banned_at IS NULL
        ) AS climb_public
      FROM recaps r
      WHERE r.user_id = ${userId}
        AND r.type = 'weekly'
        AND r.period_start >= ${since}
      ORDER BY r.period_start
    `),
  ]);

  const byDay = new Map<string, { models: Set<string>; tools: Set<string> }>();
  for (const row of usage) {
    let day = byDay.get(row.date);
    if (!day) {
      day = { models: new Set(), tools: new Set() };
      byDay.set(row.date, day);
    }
    if (row.source) day.tools.add(toolFamily(row.source));
    for (const model of row.modelsUsed ?? []) {
      if (model) day.models.add(friendlyModelName(model));
    }
  }

  const variety: QuestVarietyDay[] = [...byDay]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => ({
      date,
      models: [...day.models].sort(),
      tools: [...day.tools].sort(),
    }));

  const standings: QuestStanding[] = [];
  for (const row of standingRows) {
    if (row.rank === null || row.total === null) continue;
    const total = Number(row.total);
    standings.push({
      weekStart: row.period_start,
      rank: Number(row.rank),
      total,
      rival: opponent(total, row.rival_rank, row.rival_gap, row.rival_username, row.rival_public),
      climb: opponent(total, row.climb_rank, row.climb_gap, row.climb_username, row.climb_public),
    });
  }

  return { variety, standings };
}
