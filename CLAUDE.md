# clawdboard

AI coding agent leaderboard — track and compare usage, costs, tokens, streaks, and model breakdowns across Claude Code, OpenCode, and Codex.

## Monorepo Structure

```
clawdboard/
├── src/                    ← Next.js web app
│   ├── app/                  Pages, layouts, API routes, cron
│   ├── components/           React components (auth, game, layout, leaderboard, profile, teams, ui)
│   ├── lib/                  Shared utilities (db, auth, env, sync)
│   └── actions/              Server actions
├── cli/                    ← CLI package (npm: clawdboard)
├── opencode-plugin/        ← OpenCode plugin (npm: clawdboard-opencode)
├── messages/               ← i18n translation files (EN, FR, DE, ES)
├── drizzle/                ← DB migrations
└── docker-compose.yml      ← Local Postgres for dev
```

## Tech Stack

- **Framework:** Next.js 15.5 (App Router, Turbopack)
- **Language:** TypeScript
- **Auth:** NextAuth v5 (GitHub OAuth; dev credentials mode for local)
- **Database:** Neon (serverless Postgres) + Drizzle ORM
- **Styling:** Tailwind CSS v4
- **i18n:** next-intl (EN/FR/DE/ES)
- **Hosting:** Vercel
- **Analytics:** Vercel Analytics, Vercel Speed Insights, Plausible

## Development

### Quick start (no secrets needed)

```bash
npm install
npm run db:setup    # Docker Postgres + schema push + seed data
npm run dev         # http://localhost:3001 — sign in as dev-alice
```

### Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server on port 3001 |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run test` | Unit tests (`node --test`, no framework) |
| `npm run db:setup` | Docker Postgres + schema push + seed |
| `npm run db:push` | Push Drizzle schema to DB |
| `npm run seed` | Seed sample data |

### Dev auth mode

When `AUTH_GITHUB_ID` is not set, the app uses credentials-based login instead of GitHub OAuth. Sign in at `/signin` with any seeded username (e.g., `dev-alice`). Hardcoded to `NODE_ENV=development` only.

### Database driver auto-detection

- URLs containing `neon.tech` use Neon HTTP driver (production)
- All other URLs use standard `pg` driver (local Docker Postgres)

## Important Rules

### CSP (Content Security Policy)
Defined in `next.config.ts`. When adding third-party scripts/services, update CSP accordingly. Key gotcha: `form-action` must include OAuth provider domains — Chrome enforces it on redirect targets, causing silent failures.

### Database
- **No `db.transaction()`** — Neon HTTP driver does not support transactions. Use individual queries.
- **drizzle-kit** needs `DATABASE_URL` exported manually (does not read `.env.local`).
- **Materialized views** are created via raw SQL (`db.execute()` in `/api/cron/refresh`). In production, Vercel cron runs this hourly.
- **Local dev uses `pg` driver** — `docker-compose.yml` provides Postgres. Seed script creates materialized views automatically.

### Public-data snapshot
Neon bills for every minute the database is awake, and crawlers on profile and stats pages used to keep it awake all day. Public reads now answer from precomputed JSON files in a **private** Vercel Blob store (`src/lib/snapshot`), and the database only wakes for syncs, the cron and signed-in actions.

- **Readers in `src/lib/db/cached.ts` are snapshot-first.** A call the snapshot holds never touches the database; anything else (custom range, non-default sort, unknown user, missing or 3h-stale file) falls through to the live query. Pages import readers from `cached.ts`, not the raw query modules.
- **Writers:** the hourly cron rewrites every file and drops users who are gone; `/api/sync` rewrites the leaderboard file and the user's own file in `after()`; account deletion, cooking link, pinned and earned badges, recap views and team changes rewrite what they change. Bans show within the hour. A write never replaces a file built from newer data, so overlapping rebuilds are safe.
- **Adding a public read:** add a spec to `SNAP` in `src/lib/snapshot/index.ts`, wrap the reader with `snapshotFirst`, and build the calls pages make by default in `build.ts`. A read with no built entry still works; it just wakes the database.
- **The files hold unredacted rows** (free-pass state included), which pages redact as before. Keep the store private.
- **Local:** off by default (every read is live). `SNAPSHOT_DIR=/some/dir` writes the files to disk instead; hit `/api/cron/refresh` to build them.

### Streaks and free passes
A streak counts days the user was active, back from today (or yesterday, since today isn't over). Every 75 days of an unbroken streak banks one free pass; a pass covers one missed day and unused passes accumulate. A covered day keeps the run alive but does not add to the count.

Passes apply to the current streak only and never reach back before `PASSES_LIVE_FROM` (the ship date, in `src/lib/streak.ts`; bump it if the deploy slips). A gap from before that date stays a break, so shipping the feature didn't stitch anyone's old run onto their current one. The current streak's pre-launch days do count towards earning passes. For local dev, `STREAK_PASSES_LIVE_FROM=2000-01-01` on both `npm run seed` and `npm run dev` lets the seeded demo gaps (which sit a few days in the past) be covered.

- **The fold is the source of truth:** `src/lib/streak.ts`. Whether a gap survives depends on the pass balance, which depends on how the run got there, so this can't be a window function. `computeStreakSnapshot()` is a pure function of the dates; `resolveStreak()` applies the clock.
- **The result is stored, not recomputed per query.** One row per user in `user_streaks`, written by `/api/sync` and rebuilt for everyone by the hourly cron. A snapshot only changes when the user's daily rows change, so nothing else writes it (page views never do). The leaderboard, teams, recaps and `leaderboard_mv` all read it.
- **`streakSelect()` in `src/lib/db/streak-state.ts` is the SQL mirror of `resolveStreak()`.** It ages a stored snapshot to `CURRENT_DATE`. Change one, change the other (and the inline copies in the `leaderboard_mv` definition in `schema.ts`, `/api/cron/refresh`, and `scripts/seed.mjs`).
- **Free-pass state is private to its owner.** The streak *number* is public, but how many passes someone has banked, and whether a pass is currently holding their streak open, is not. The queries fetch it for every row, so `redactStreakPasses()` zeroes it for everyone but the viewer before it reaches a client component. The profile page builds a redacted `StreakState` for non-owners and mounts `StreakPassCelebration` for the owner only. Redact server-side, never by hiding it in the component: a client component's props ship in the serialized page payload whether or not it renders anything. `GET /api/leaderboard` is unauthenticated and must never carry it, and `leaderboard_mv` feeds public stats so it holds the streak number only. The token-authenticated `POST /api/sync` response returns the caller's own.
- **After deploying a change to the fold**, run the cron once so stored snapshots are rebuilt: `curl -H "Authorization: Bearer $CRON_SECRET" https://clawdboard.ai/api/cron/refresh`. Until it runs, users with no row read as a 0 streak.
- `src/lib/streak.test.ts` covers the fold. Run with `npm test`.

### Weekly orders, XP and kitchen ranks
Every week (Monday to Sunday, UTC) there is a menu of three orders: a starter, a main and a chef's special, the same for everyone. Finishing one pays XP, and clearing all three pays a clean-plate bonus. XP is badge XP plus order XP, and the kitchen rank is read off the total; the starred ranks above Master Chef are only reachable through orders.

Orders ask for things nothing else rewards. **No order counts active days**: that is what streaks are for, and an order a streak completes on its own is a second payout for the same behaviour. There are three kinds: *variety* (use more models or tools, or a model you haven't touched in four weeks), *rivalry* (out-spend whoever finished just above you last week) and *personal* (beat your own recent best).

- **Nothing is stored for orders.** `src/lib/quests.ts` is a pure function of the date, the user's daily rows, and `QuestData` from `getUserQuestData()` in `src/lib/db/quests.ts`: the models and tools used each day (from the synced rows) and each week's final standing (from the weekly recap). `computeFullBadgeState()` in `src/lib/badges.ts` folds order XP into `totalXp`; pass it the quest data wherever XP is shown, or variety orders read as untouched.
- **Rivalry targets come from the weekly recap, not the live board.** A recap records the user's rank, their total, the person one place above (`rivalUsername`, `rivalGap`) and the person three places above (`climbUsername`, `climbGap`). The order aims at what that person spent *last* week, so the target is fixed on Monday and progress only goes up: an order that is done cannot come undone because someone else synced. Never point an order at this week's live standings.
- **Standings arrive a few hours into Monday** (`/api/cron/recaps` at 07:00 UTC, then a snapshot rebuild). Until then a rivalry order is "pending" for anyone who was active last week. If the recap never arrives, from Tuesday the order falls back to the user's own last week rather than staying out of reach. Someone who wasn't on last week's board only has to get on this one.
- **Never edit a season that has started.** A past week's menu decides XP people already have, so changing the rotation, a target or the XP values rewrites history for everyone. To change what is on offer, append a season to `SEASONS` with a future start date. The same goes for `friendlyModelName()` and `toolFamily()`: they decide what counts as one model or one tool.
- **Every order must be winnable and stay winnable.** Every branch of a rivalry target resolves to a number the user can reach, and nothing may be lost by missing a particular day. Keep a rivalry and a variety order on every menu, and never pair two orders where finishing one finishes the other.
- **Order progress is public.** It is derived from usage and recap standings a profile already shows, and a rival is only named while they have a public profile. The player card on the leaderboard is the viewer's own and is the only place the streak line ("today isn't in yet", "a pass is holding it") appears, since that carries pass state.
- **Celebrations are per browser.** `QuestToaster` remembers which of this week's orders it has announced in `localStorage`, like the badge and streak modals.
- **Team orders don't exist yet**, on purpose: a week's result would depend on who was on the team that week, which nothing records, and someone without a team could never clear the menu.
- For local dev, `QUESTS_LIVE_FROM=2026-09-07` on `npm run dev` moves the first season back so seeded history has weeks to count; `npm run seed` writes last week's recap for every demo user so rivalry orders have someone to aim at. `src/lib/quests.test.ts` covers the rules.

### Design system
The look is "Marigold Terminal": near-black, one brand colour (marigold, with ember as the hot end of its gradients), Syne for display and Fira Code for everything else. Tokens and the shared classes live in `src/app/globals.css`. Reach for these before writing one-off styles: `.panel` (standard card), `.panel-accent` (the card that is about the viewer), `.well` (recessed tile inside a card), `.btn-primary`, `.eyebrow` (small caps label), `.text-marigold` (gradient headline text), `.hud-bar` (segmented progress bar, width from `--value`), `.ticket` and `.stamp` (order tickets). Page roots don't set a background: the lit backdrop is on `body`.

### i18n
Translation files live in `messages/` (EN, FR, DE, ES). Use `next-intl` APIs for all user-facing strings.

### CLI Publishing (npm)

Publishing runs in GitHub Actions via npm trusted publishing (`.github/workflows/publish-cli.yml`); there is no npm token anywhere. To release:

```bash
cd cli && npm version patch --no-git-tag-version && npm install
cd .. && git add cli/package.json cli/package-lock.json cli/CHANGELOG.md
git commit -m "chore(cli): release X.Y.Z" && git tag vX.Y.Z && git push origin main vX.Y.Z
```

The workflow checks that the tag matches `cli/package.json`, runs the tests, builds, and publishes with provenance. Date the `[Unreleased]` section of `cli/CHANGELOG.md` in the same commit. `README.md` in `cli/` is the npm landing page.

### Environment
- Variables validated with `@t3-oss/env-nextjs` in `src/lib/env.ts`
- Set `SKIP_ENV_VALIDATION=1` to build without secrets (static pages work without env vars)
- Never commit `.env*` files
