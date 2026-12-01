import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CLEAN_PLATE_XP, type QuestLog, type QuestProgress } from "@/lib/quests";
import { formatCostNumber, formatTokensCompact } from "@/lib/format";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { QuestCountdown } from "./QuestCountdown";

/** "2/3 models" or "$12.40 / $30.00": where an order stands, in its own unit. */
function useQuestProgressLabel() {
  const t = useTranslations("quests");
  const locale = useLocale();
  return (quest: QuestProgress) => {
    if (quest.rival?.mode === "pending") return t("progressPending");
    if (quest.rival?.mode === "unranked") return t("progressUnranked");
    const count = {
      value: Math.min(quest.value, quest.target),
      target: quest.target,
    };
    switch (quest.unit) {
      case "models":
        return t("progressModels", count);
      case "newModels":
        return t("progressNewModels", count);
      case "tools":
        return t("progressTools", count);
      case "tokens":
        return t("progressAmount", {
          value: formatTokensCompact(quest.value, locale),
          target: formatTokensCompact(quest.target, locale),
        });
      case "cost":
        return t("progressAmount", {
          value: `$${formatCostNumber(quest.value, locale)}`,
          target: `$${formatCostNumber(quest.target, locale)}`,
        });
    }
  };
}

/**
 * What the order asks for, in plain words. The kitchen name is a label; this
 * is the line people act on, so it always says the actual goal. Rivalry
 * orders name who they are aimed at and link to them.
 */
function QuestGoal({ quest }: { quest: QuestProgress }) {
  const t = useTranslations("quests");
  const rival = quest.rival;

  if (!rival) return <>{t(`items.${quest.id}.goal`)}</>;
  if (rival.mode === "pending") return <>{t("goalPending")}</>;
  if (rival.mode === "unranked") return <>{t("goalUnranked")}</>;
  if (rival.mode === "self") return <>{t(`items.${quest.id}.goalSelf`)}</>;

  return (
    <>
      {t.rich(`items.${quest.id}.goal`, {
        rank: rival.rank ?? 0,
        rival: () =>
          rival.username ? (
            <Link
              href={`/user/${encodeURIComponent(rival.username)}`}
              className="font-semibold text-accent transition-colors hover:text-accent-bright"
            >
              {rival.username}
            </Link>
          ) : (
            <span>{t("rivalAnon")}</span>
          ),
      })}
    </>
  );
}

function Ticket({ quest }: { quest: QuestProgress }) {
  const t = useTranslations("quests");
  const progressLabel = useQuestProgressLabel();

  return (
    <li className="ticket flex flex-col gap-2.5 p-3.5 pt-4" data-done={quest.done}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="eyebrow min-w-0 truncate">
          {t(`course.${quest.course}`)}
          <span className="mx-1.5 text-border-bright">/</span>
          <span className={quest.done ? "text-success" : "text-accent/80"}>
            {t(`items.${quest.id}.title`)}
          </span>
        </p>
        <span
          className={`shrink-0 font-mono text-[10px] font-semibold tabular-nums ${
            quest.done ? "text-success" : "text-accent"
          }`}
        >
          {t("xpReward", { xp: quest.xp })}
        </span>
      </div>

      <p className="font-mono text-[13px] font-medium leading-snug text-foreground/90">
        <QuestGoal quest={quest} />
      </p>

      <div className="mt-auto pt-1">
        <div
          className="hud-bar"
          data-tone={quest.done ? "done" : undefined}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={quest.percent}
          aria-label={t(`items.${quest.id}.title`)}
          style={{ "--value": quest.percent } as React.CSSProperties}
        >
          <span />
        </div>
        <div className="mt-1.5 flex h-5 items-center justify-between gap-2 font-mono text-[10px]">
          <span className="truncate tabular-nums text-dim">{progressLabel(quest)}</span>
          {quest.done && (
            <span className="stamp shrink-0 text-success">{t("done")}</span>
          )}
        </div>
      </div>
    </li>
  );
}

interface QuestBoardProps {
  questLog: QuestLog;
  /** The owner gets "your" copy; visitors read about someone else. */
  isOwner: boolean;
}

/**
 * This week's three orders as tickets on the rail, with the running totals.
 * Everything on it is derived from usage and weekly standings that are already
 * public on the profile, so it shows for visitors too.
 */
export function QuestBoard({ questLog, isOwner }: QuestBoardProps) {
  const t = useTranslations("quests");
  const week = questLog.current;
  if (!week) return null;

  const served = week.quests.filter((q) => q.done).length;

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="orders-heading">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <p className="eyebrow mb-1.5">
            {t("seasonWeek", { season: week.season, week: week.week })}
          </p>
          <h2
            id="orders-heading"
            className="flex items-center gap-2 font-display text-lg font-bold text-foreground"
          >
            {t("title")}
            <InfoTooltip text={t("explainer")} />
          </h2>
        </div>
        <div className="text-right font-mono text-[11px]">
          <p className="tabular-nums text-foreground/80">
            <span className={week.cleared ? "text-success" : "text-accent"}>
              {t("served", { done: served, total: week.quests.length })}
            </span>
            <span className="mx-1.5 text-dim">&middot;</span>
            {t("xpOfXp", { earned: week.xpEarned, total: week.xpAvailable })}
          </p>
          <QuestCountdown className="text-dim" />
        </div>
      </div>

      <ul className="grid gap-3 pt-1 sm:grid-cols-3">
        {week.quests.map((quest) => (
          <Ticket key={quest.id} quest={quest} />
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border/60 pt-4 font-mono text-[11px]">
        <p className={week.cleared ? "text-success" : "text-muted"}>
          <span aria-hidden="true" className="mr-1.5">
            {week.cleared ? "✓" : "○"}
          </span>
          {week.cleared
            ? t("cleanPlateDone", { xp: CLEAN_PLATE_XP })
            : t(isOwner ? "cleanPlateHint" : "cleanPlateHintOther", {
                xp: CLEAN_PLATE_XP,
              })}
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums text-dim">
          <span>{t("totalServed", { count: questLog.questsCompleted })}</span>
          <span>{t("totalCleared", { count: questLog.weeksCleared })}</span>
          {questLog.clearStreak > 1 && (
            <span className="text-accent/80">
              {t("clearStreak", { count: questLog.clearStreak })}
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

/** The same three orders as compact rows, for the player card. */
export function QuestList({ questLog }: { questLog: QuestLog }) {
  const t = useTranslations("quests");
  const progressLabel = useQuestProgressLabel();
  const week = questLog.current;
  if (!week) return null;

  return (
    <div>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <p className="eyebrow">{t("title")}</p>
        <QuestCountdown className="font-mono text-[10px] text-dim" />
      </div>
      <ul className="space-y-3">
        {week.quests.map((quest) => (
          <li key={quest.id}>
            <p
              className={`flex gap-1.5 font-mono text-[11px] leading-snug ${
                quest.done ? "text-success" : "text-foreground/85"
              }`}
            >
              <span aria-hidden="true">{quest.done ? "✓" : "▸"}</span>
              <span className="min-w-0">
                <QuestGoal quest={quest} />
              </span>
            </p>
            <div
              className="hud-bar !h-1.5 mt-1.5"
              data-tone={quest.done ? "done" : undefined}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={quest.percent}
              aria-label={t(`items.${quest.id}.title`)}
              style={{ "--value": quest.percent } as React.CSSProperties}
            >
              <span />
            </div>
            <p className="mt-1 flex items-baseline justify-between gap-2 font-mono text-[10px] text-dim">
              <span className="truncate">{t(`items.${quest.id}.title`)}</span>
              <span className="shrink-0 tabular-nums">
                {quest.done ? t("xpReward", { xp: quest.xp }) : progressLabel(quest)}
              </span>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 font-mono text-[10px] text-dim">
        {week.cleared
          ? t("cleanPlateDone", { xp: CLEAN_PLATE_XP })
          : t("cleanPlateHint", { xp: CLEAN_PLATE_XP })}
      </p>
    </div>
  );
}
