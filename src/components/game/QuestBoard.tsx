import { useLocale, useTranslations } from "next-intl";
import { CLEAN_PLATE_XP, type QuestLog, type QuestProgress } from "@/lib/quests";
import { formatTokensCompact } from "@/lib/format";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { QuestCountdown } from "./QuestCountdown";

/** "2/3 days" or "1.2M / 1.5M": where an order stands, in its own unit. */
export function useQuestProgressLabel() {
  const t = useTranslations("quests");
  const locale = useLocale();
  return (quest: QuestProgress) =>
    quest.unit === "days"
      ? t("progressDays", {
          value: Math.min(quest.value, quest.target),
          target: quest.target,
        })
      : t("progressTokens", {
          value: formatTokensCompact(quest.value, locale),
          target: formatTokensCompact(quest.target, locale),
        });
}

function Ticket({ quest }: { quest: QuestProgress }) {
  const t = useTranslations("quests");
  const progressLabel = useQuestProgressLabel();

  return (
    <li className="ticket flex flex-col gap-2 p-3.5 pt-4" data-done={quest.done}>
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow">{t(`course.${quest.course}`)}</span>
        <span
          className={`font-mono text-[10px] font-semibold tabular-nums ${
            quest.done ? "text-success" : "text-accent"
          }`}
        >
          {t("xpReward", { xp: quest.xp })}
        </span>
      </div>

      <div>
        <p
          className={`font-display text-sm font-bold ${
            quest.done ? "text-foreground" : "text-foreground/90"
          }`}
        >
          {t(`items.${quest.id}.title`)}
        </p>
        <p className="mt-0.5 font-mono text-[11px] leading-snug text-muted">
          {t(`items.${quest.id}.desc`)}
        </p>
      </div>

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
        <div className="mt-1.5 flex h-5 items-center justify-between font-mono text-[10px]">
          <span className="tabular-nums text-dim">{progressLabel(quest)}</span>
          {quest.done && <span className="stamp text-success">{t("done")}</span>}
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
 * Everything on it is derived from daily usage that is already public on the
 * profile, so it shows for visitors too.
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

/** The same three orders as one-line rows, for the player card. */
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
      <ul className="space-y-2.5">
        {week.quests.map((quest) => (
          <li key={quest.id}>
            <div className="mb-1 flex items-baseline justify-between gap-2 font-mono text-[11px]">
              <span
                className={`truncate ${quest.done ? "text-success" : "text-foreground/85"}`}
                title={t(`items.${quest.id}.desc`)}
              >
                <span aria-hidden="true" className="mr-1.5">
                  {quest.done ? "✓" : "▸"}
                </span>
                {t(`items.${quest.id}.title`)}
              </span>
              <span className="shrink-0 tabular-nums text-dim">
                {quest.done ? t("xpReward", { xp: quest.xp }) : progressLabel(quest)}
              </span>
            </div>
            <div
              className="hud-bar !h-1.5"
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
          </li>
        ))}
      </ul>
      <p className="mt-2.5 font-mono text-[10px] text-dim">
        {week.cleared
          ? t("cleanPlateDone", { xp: CLEAN_PLATE_XP })
          : t("cleanPlateHint", { xp: CLEAN_PLATE_XP })}
      </p>
    </div>
  );
}
