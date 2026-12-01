interface LogItem {
  title: string;
  type: "feature" | "fix" | "improvement";
  description: string;
  image?: string; // path relative to /public, e.g. "/log/recap-stories.png"
}

export interface LogEntry {
  date: string; // YYYY-MM-DD
  items: LogItem[];
}

export const logEntries: LogEntry[] = [
  {
    date: "2026-11-30",
    items: [
      {
        title: "Weekly orders",
        type: "feature",
        description:
          "Every Monday the kitchen posts a menu of three orders: a starter, a main and a chef's special, the same for everyone. None of them count active days, because streaks already do that. Variety orders ask for more models or tools than you usually reach for, or one you haven't touched in a month. Rivalry orders name the person who finished just above you last week and ask you to out-spend what they spent; that target is fixed on Monday, so it can't move while you chase it. Each order pays XP and clearing all three adds a clean-plate bonus. Your progress is on your profile and on the leaderboard, with an \"Order up!\" when one lands.",
      },
      {
        title: "Stars above Master Chef",
        type: "feature",
        description:
          "Order XP counts towards your kitchen rank, and there are three new ranks past Master Chef: One-Star, Two-Star and Three-Star Chef. Badges alone no longer get you to the top; the stars are earned week by week. Six new badges mark your first order, your tenth and fiftieth, and your first, fourth and twelfth clean plate.",
      },
      {
        title: "A podium, a player card and a trophy case",
        type: "feature",
        description:
          "The top three now stand on a podium above the table, crown included. Signed in, you get a player card with your rank, XP bar, this week's orders, exactly how many dollars separate you from the person above you, and whether today's streak day is in yet. Profiles show every badge you've earned as a medal, coloured by how rare it is, and yours also shows the three badges you're closest to.",
      },
      {
        title: "A fresh coat of marigold",
        type: "improvement",
        description:
          "Same black-and-marigold terminal, more depth: a lit backdrop, cards that catch the light, segmented progress bars, a ticker of what's happening on the board, and a header that finally has navigation. There's also something in there for people who remember a certain cheat code.",
      },
    ],
  },
  {
    date: "2026-11-17",
    items: [
      {
        title: "Claude Code sync takes seconds, not minutes",
        type: "improvement",
        description:
          "Syncing Claude Code usage used to re-read every transcript on every run, which took over four minutes on a machine with 9 GB of history. The CLI now reads each transcript once and remembers the result, so the first sync takes about 14 seconds and later ones about a second. Your numbers don't change. Part of CLI 0.3.10.",
      },
      {
        title: "The Carcinization Event, remastered",
        type: "improvement",
        description:
          "The 200-day takeover is now one continuous show. Your profile glitches and collapses like a CRT, a kernel panic waits for a keypress, and CLAWD-BIOS boots in amber. Then every day of your real streak lights up on a calendar grid, speeding through the tiers before it implodes, and CLAWD PRIME is crowned with fireworks and your stats. It has synthesized sound and a replay button, and it pauses while the tab is hidden.",
      },
      {
        title: "A proper ceremony for day 100",
        type: "feature",
        description:
          "Reaching 100 days used to get the generic tier-up pop-up. Now a dial of 100 ticks lights up one day at a time, each in the colour of the tier you were in that day, then bursts into gold sparks and settles into the spinning Eternal halo, with a card to share, invite a team or replay. Click, Space or Esc skips ahead, sound stays off until you switch it on, and reduced-motion gets a still version.",
      },
      {
        title: "Codex totals no longer count forks and sub-agents twice",
        type: "fix",
        description:
          "Forked sessions and sub-agents start with a copy of their parent's token counts, and the CLI added that copy again for every fork. One multi-agent user came out about 5x too high. The CLI now counts each session's own usage once, and usage from before a context-window reset is no longer dropped. Fixed in CLI 0.3.7; sessions without forks come out the same.",
      },
      {
        title: "Cursor and Hermes sync again after npm 12",
        type: "fix",
        description:
          "If you installed with npm 12, Cursor and Hermes usage stopped syncing without any message. npm 12 skips the build step for the SQLite module they read. The CLI now falls back to Node's built-in SQLite (Node 22.13+ or 23.4+), so update to CLI 0.3.8 and they sync again.",
      },
      {
        title: "Your streak after every sync",
        type: "feature",
        description:
          "`clawdboard sync` now ends with your current streak, how many free passes you have banked, and whether a pass is holding the streak open, like \"89 day streak · 2 free passes banked\". Only you see it, because pass balances stay private. Part of CLI 0.3.7.",
      },
      {
        title: "Background sync every 4 hours",
        type: "improvement",
        description:
          "Background syncs now run every 4 hours instead of 2. That lets the leaderboard's database sleep longer without making the board noticeably staler. Your hooks update on the next background run, and `clawdboard sync` still sends everything on demand. Part of CLI 0.3.9.",
      },
    ],
  },
  {
    date: "2026-09-21",
    items: [
      {
        title: "Streaks now come with free passes",
        type: "feature",
        description:
          "Every 75 days of an unbroken streak banks a free pass. A pass covers one missed day, so a travel day or a weekend off no longer wipes out months of work, and unused passes stack up -- three banked passes cover three missed days, together or spread apart. The day a pass covers doesn't add to the number, so a 200-day streak still means 200 days you actually showed up. Your passes are yours alone: your profile shows what you have banked and how far off the next one is, covered days show in blue on your activity grid, and a snowflake marks your own leaderboard row when a pass is holding the streak open. Nobody else sees any of it -- to everyone else your streak is just a number. Nothing to enable and nothing to claim, either: passes are counted from your current streak, so if it's already past day 75 you have one waiting. They start covering missed days today, so a streak that had already broken stays broken.",
      },
    ],
  },
  {
    date: "2026-08-27",
    items: [
      {
        title: "Three new tools: Pi, Hermes, DeepSeek Harness",
        type: "feature",
        description:
          "clawdboard now tracks Pi (the terminal coding harness from Armin Ronacher and Mario Zechner), Nous Research's Hermes Agent, and DeepSeek Harness (dsh). Nothing to configure: the CLI reads Pi's session logs from ~/.pi/agent/sessions/, Hermes's state database at ~/.hermes/state.db, and dsh's session logs from ~/.dsh/sessions/ on your next sync. For Hermes, interactive sessions count (terminal, desktop app, editor integrations, web UI); scheduled cron jobs and conversations through its Telegram, Discord, or other chat gateways are left out. Each shows up as its own source on your profile and the leaderboard.",
      },
      {
        title: "GitHub sign-in works again",
        type: "fix",
        description:
          "GitHub started sending an extra iss parameter on OAuth callbacks that our auth library rejected, so every sign-in attempt bounced to a \"Configuration\" error. Updated the auth library to accept it. No action needed on your side.",
      },
      {
        title: "Full French, German, and Spanish coverage",
        type: "improvement",
        description:
          "The last pockets of hardcoded English are gone: the feedback widget, recap banners and stories, badge group labels, the team join card, calendar weekday headers, and screen-reader labels on icon buttons now follow your chosen language. Keyboard and screen-reader users also get proper labels on controls that had none.",
      },
      {
        title: "API tokens now stored as hashes",
        type: "fix",
        description:
          "Your CLI token is looked up by its SHA-256 hash instead of the raw value, so the database never compares the secret directly. Existing tokens keep working, nothing to re-run.",
      },
    ],
  },
  {
    date: "2026-08-10",
    items: [
      {
        title: "Codex, Gemini, Copilot, and Antigravity costs were overcounted",
        type: "fix",
        description:
          "Those tools report cached tokens as part of the input count, but the CLI treated them like Claude Code (where they're separate) and counted the cached portion twice. With most Codex traffic cached, that inflated token totals roughly 2x and cost up to 8x. Fixed in CLI 0.3.5 and all historical data has been corrected on the server. Older CLI versions can no longer sync those four sources, so update if you haven't.",
      },
    ],
  },
  {
    date: "2026-07-15",
    items: [
      {
        title: "The Carcinization Event",
        type: "feature",
        description:
          "Hit a 200-day streak and your next profile visit triggers a full-screen takeover: the streak counter overflows, the site kernel-panics, CLAWD-BIOS reboots with your real stats in the boot log, and CLAWD PRIME arrives to explain that carcinisation has run in reverse. You come out the other side with a new tier-7 \"Transcendent\" 🦀 aura on every streak surface and the \"Bicentennial\" badge. Plays once; Esc skips it.",
        image: "/log/carcinization-event.png",
      },
    ],
  },
  {
    date: "2026-06-19",
    items: [
      {
        title: "Cursor usage now tracked",
        type: "feature",
        description:
          "Added Cursor as a source. The CLI reads token counts and model names from Cursor's local state database (never prompts or code). One caveat: Cursor moved conversation data server-side in late 2025, so local data only covers usage before that.",
      },
      {
        title: "Compare your usage against anyone",
        type: "feature",
        description:
          "The profile Usage chart has a new \"+ Compare\" picker that overlays another user's line on the same axis, with per-user totals and a gap factor. The comparison lives in the URL (?vs=username), so you can share a link straight to the matchup.",
        image: "/log/compare-users.png",
      },
      {
        title: "Daily, weekly, or monthly view on the usage chart",
        type: "feature",
        description:
          "A View dropdown rolls the chart up into weekly or monthly buckets, which makes longer periods readable instead of a wall of daily spikes. Appears whenever the selected period spans 8+ days.",
        image: "/log/usage-view-toggle.png",
      },
      {
        title: "Numbers follow your language",
        type: "improvement",
        description:
          "Token counts and costs now format with your chosen language instead of whatever locale the server or browser happened to have (so /fr shows 2 330 479 while English keeps 2,330,479). Leaderboard cost columns also gained thousand separators.",
      },
      {
        title: "Stable leaderboard ordering on ties",
        type: "fix",
        description:
          "Users with identical scores could appear on two leaderboard pages or none, and tied teams could swap places between refreshes. Ties now break deterministically.",
      },
      {
        title: "CLI: clearer errors and setup warnings",
        type: "improvement",
        description:
          "clawdboard leaderboard now validates --limit and --period up front with a clear message instead of silently clamping, and clawdboard setup warns you when the OpenCode plugin or Codex hook fails to install rather than pretending everything auto-syncs.",
      },
    ],
  },
  {
    date: "2026-06-15",
    items: [
      {
        title: "Accents restored in French, German, and Spanish",
        type: "fix",
        description:
          "The FR/DE/ES translations had been generated without diacritics (no é, ü, ß, ñ). All three are fixed.",
      },
    ],
  },
  {
    date: "2026-06-10",
    items: [
      {
        title: "Live model pricing",
        type: "improvement",
        description:
          "The CLI now pulls current prices from LiteLLM's pricing table at sync time (cached for 24 hours) instead of relying on a static list that went stale every time a model launched. New models get billed at their real rate from day one; offline syncs fall back to the built-in table.",
      },
    ],
  },
  {
    date: "2026-05-28",
    items: [
      {
        title: "Activity heatmap dots on the right weekday",
        type: "fix",
        description:
          "Cells were placed in insertion order rather than by actual day of week, so the whole grid was shifted by the start date's offset (a Tuesday could render on the Saturday row).",
      },
    ],
  },
  {
    date: "2026-05-12",
    items: [
      {
        title: "Sign-in hiccups no longer 500",
        type: "fix",
        description:
          "A stale tab or back-button re-entry during GitHub sign-in used to land on a raw 500 error page. It now returns you to the sign-in page with a \"try again\" banner.",
      },
    ],
  },
  {
    date: "2026-05-11",
    items: [
      {
        title: "OpenCode usage after its database switch",
        type: "fix",
        description:
          "OpenCode moved from JSON files to a SQLite database in late April, which made all usage after the switch invisible to the CLI. It now reads the database directly (falling back to JSON only when the DB is empty), and sessions with only reasoning or cache tokens are no longer skipped.",
      },
    ],
  },
  {
    date: "2026-05-05",
    items: [
      {
        title: "Deleting local sessions no longer shrinks your YTD",
        type: "fix",
        description:
          "Previously, if you cleared old Claude Code session files to reclaim disk space, your next sync would overwrite the server's per-day totals with the smaller numbers — silently erasing past usage from your dashboard. The sync endpoint now keeps the higher value per (date, source, machine), so deleting local files is non-destructive. To genuinely correct an inflated day (e.g. after a CLI bug double-counted), run `clawdboard sync --reset` to overwrite the server totals with your current local numbers.",
      },
    ],
  },
  {
    date: "2026-05-04",
    items: [
      {
        title: "Claude Code Desktop usage now tracked",
        type: "feature",
        description:
          "clawdboard now captures Claude Code Desktop sessions (Cowork and Dispatch) alongside the CLI. After your next sync, desktop usage shows up as its own source on your profile and the leaderboard so you can see how much work you're doing in each environment.",
      },
      {
        title: "Three new tools: Gemini CLI, Copilot CLI, Antigravity",
        type: "feature",
        description:
          "Added support for Google Gemini CLI, GitHub Copilot CLI, and Google Antigravity. Antigravity is opt-in (run `clawdboard antigravity enable`) since it requires hitting Google's usage API. Each shows up as a separate source on your profile and the leaderboard.",
      },
      {
        title: "OpenCode now split by provider tier",
        type: "improvement",
        description:
          "OpenCode usage is broken out by tier — OpenCode Go and OpenCode Zen sessions now appear separately from your Anthropic, OpenAI, or OpenRouter usage routed through OpenCode. Previously everything was bucketed under a single \"OpenCode\" total, which hid which subscription you were actually using. Older data is reassigned on your next sync.",
      },
      {
        title: "Mobile, accessibility, and visual polish",
        type: "improvement",
        description:
          "A round of design fixes: stronger contrast on muted text for WCAG AA compliance, a global focus-visible ring for keyboard navigation, headlines that scale with viewport, structured skeletons on profile charts while data loads, larger touch targets on time-filter pills, and several mobile fixes (leaderboard no longer overflows, footer nav wraps, long usernames wrap).",
      },
      {
        title: "Team creation reliability and tighter security defaults",
        type: "fix",
        description:
          "Creating a team is now atomic — a failure mid-creation no longer leaves orphaned, unreachable teams in your account. The CLI also stores its config token with restrictive 0600 permissions (previously world-readable on shared machines), and session lifetimes were shortened (user sessions 2 years → 30 days, admin sessions 24h → 4h). Existing sessions keep their current expiry.",
      },
    ],
  },
  {
    date: "2026-04-19",
    items: [
      {
        title: "More reliable leaderboard around the top of the hour",
        type: "fix",
        description:
          "The hourly job that refreshes the leaderboard was briefly taking the data offline while it rebuilt, causing occasional 500 errors on page loads and CLI sync requests near each refresh. It now refreshes in place without blocking reads or writes — the site stays available through every tick.",
      },
      {
        title: "Safer Codex config cleanup on upgrade",
        type: "improvement",
        description:
          "The Codex legacy-block cleanup now matches only the exact 3-line block we originally wrote, so any [[hooks.*]] sections or top-level `hooks = ...` assignments you added yourself are left untouched.",
      },
    ],
  },
  {
    date: "2026-04-17",
    items: [
      {
        title: "Fix Codex CLI hook installation",
        type: "fix",
        description:
          "The Codex auto-sync hook was writing to config.toml with unescaped quotes, which broke Codex's TOML parser and prevented the CLI from starting. It was also using the wrong file — Codex reads hooks from hooks.json, not config.toml. The CLI now writes a valid ~/.codex/hooks.json and sets features.codex_hooks = true in config.toml, and auto-heals any legacy broken block on upgrade. Affected users: run `npx clawdboard@latest setup` (or manually delete the `# clawdboard auto-sync` block from ~/.codex/config.toml first if Codex won't start).",
      },
    ],
  },
  {
    date: "2026-04-01",
    items: [
      {
        title: "Auto-migrate from PostToolUse to Stop hook",
        type: "fix",
        description:
          "The auto-sync hook was firing on every tool call instead of once per session, causing unnecessary CPU usage — especially with multiple concurrent sessions. This update auto-migrates your hook to the Stop event (fires once when a session ends) with a shell-level debounce. The migration happens automatically on your next sync. If you want to fix it immediately, run: clawdboard setup",
      },
    ],
  },
  {
    date: "2026-03-31",
    items: [
      {
        title: "Faster hook-sync startup",
        type: "improvement",
        description:
          "The auto-sync hook now detects if clawdboard is globally installed and calls it directly, skipping npm package resolution overhead. Falls back to npx for users without a global install.",
      },
    ],
  },
  {
    date: "2026-03-14",
    items: [
      {
        title: "Multi-tool support: OpenCode & Codex CLI",
        type: "feature",
        description:
          "clawdboard now tracks usage from OpenCode and Codex CLI alongside Claude Code. Your profile and leaderboard stats automatically break down usage by tool.",
      },
      {
        title: "Weekly & monthly recap stories",
        type: "feature",
        description:
          "Your profile now shows weekly and monthly recap cards with generative visuals — a quick snapshot of your usage patterns, top models, and activity streaks.",
        image: "/log/recap-stories.png",
      },
      {
        title: "Changelog page",
        type: "feature",
        description:
          "You're looking at it. clawdboard now has a changelog so you can keep up with new features and fixes.",
      },
      {
        title: "Contribute page",
        type: "feature",
        description:
          "New contribute page linked from the footer with ways to get involved — report bugs, request features, submit PRs, or help with translations.",
      },
      {
        title: "Updated pricing for Claude 4.6 & Gemini models",
        type: "improvement",
        description:
          "The CLI now uses current pricing for Claude 4.6 and Gemini models, so your cost estimates stay accurate as providers update their rates.",
      },
    ],
  },
  {
    date: "2025-03-12",
    items: [
      {
        title: "Better badge wizard experience",
        type: "improvement",
        description:
          "Improved the badge setup wizard for users who don't have a GitHub profile README yet. The wizard now detects this and guides you through creating one before adding your clawdboard badge.",
      },
    ],
  },
  {
    date: "2025-03-11",
    items: [
      {
        title: "Smarter sync hook",
        type: "fix",
        description:
          "Moved the auto-sync hook from PostToolUse to Stop with shell-level debounce. This prevents redundant syncs during rapid tool calls and reduces unnecessary API traffic.",
      },
      {
        title: "Team stats refresh on membership changes",
        type: "fix",
        description:
          "Team stats cache now invalidates when members join or leave. Previously, the leaderboard could show stale team totals until the next hourly refresh.",
      },
    ],
  },
  {
    date: "2025-03-10",
    items: [
      {
        title: "Teams are public by default",
        type: "improvement",
        description:
          "New teams are now public by default so they show up on the teams leaderboard immediately. You can still make your team private in team settings.",
      },
    ],
  },
  {
    date: "2025-03-09",
    items: [
      {
        title: "Team invites and notifications",
        type: "feature",
        description:
          "You can now invite people to your team directly from clawdboard. Invitees get a notification with a one-click join link. Team owners can manage pending invites from team settings.",
      },
    ],
  },
  {
    date: "2025-03-08",
    items: [
      {
        title: "Improved charts for single-day views",
        type: "improvement",
        description:
          "Single-day chart selections now show a proper bar chart instead of a confusing single-point line. Empty states and hover cursors were also cleaned up.",
      },
    ],
  },
  {
    date: "2025-03-07",
    items: [
      {
        title: "All signed-up users visible on leaderboard",
        type: "fix",
        description:
          "Users who signed up but haven't synced yet now appear on the leaderboard with zero stats instead of being invisible. This makes it easier to find and invite teammates.",
      },
      {
        title: "Cache tokens counted in totals",
        type: "fix",
        description:
          "Cache read and creation tokens are now included in total token counts across the leaderboard and team views. Previously only input and output tokens were summed.",
      },
    ],
  },
  {
    date: "2025-03-05",
    items: [
      {
        title: "Custom date range picker",
        type: "feature",
        description:
          "Added a custom date range picker to the time filter. Select any start and end date to see usage stats for exactly the period you care about.",
      },
    ],
  },
  {
    date: "2025-03-03",
    items: [
      {
        title: "Internationalization support",
        type: "feature",
        description:
          "clawdboard is now available in English, French, German, and Spanish. The site auto-detects your browser language and you can switch manually from the header.",
      },
    ],
  },
];
