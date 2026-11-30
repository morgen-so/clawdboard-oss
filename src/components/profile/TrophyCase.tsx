import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { badgeRarity, type EarnedBadge } from "@/lib/badges";
import { BadgeMedal } from "@/components/game/BadgeMedal";

interface TrophyCaseProps {
  badges: EarnedBadge[];
  pinnedBadgeIds: string[];
  isOwner: boolean;
}

/** How many of the owner's closest unearned badges to show as goals. */
const UP_NEXT = 3;

/**
 * Every badge the user has earned, as medals, pinned ones first. The owner
 * also gets the badges they are closest to, with how far along they are.
 */
export function TrophyCase({ badges, pinnedBadgeIds, isOwner }: TrophyCaseProps) {
  const t = useTranslations("trophies");
  const tBadges = useTranslations("badges");

  const pinned = new Set(pinnedBadgeIds);
  const earned = badges
    .filter((b) => b.earned)
    .sort((a, b) => {
      const pin = Number(pinned.has(b.definition.id)) - Number(pinned.has(a.definition.id));
      return pin !== 0 ? pin : b.definition.xp - a.definition.xp;
    });

  // Rank badges have no percent (they move with the board), so they never
  // show up as "almost there".
  const upNext = isOwner
    ? badges
        .filter((b) => !b.earned && b.percent > 0)
        .sort((a, b) => b.percent - a.percent)
        .slice(0, UP_NEXT)
    : [];

  if (earned.length === 0 && !isOwner) return null;

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="trophies-heading">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2
          id="trophies-heading"
          className="font-display text-lg font-bold text-foreground"
        >
          {t("title")}
        </h2>
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <span className="tabular-nums text-muted">
            {tBadges("badgeCount", { earned: earned.length, total: badges.length })}
          </span>
          {isOwner && (
            <Link
              href="/settings"
              className="text-accent transition-colors hover:text-accent-bright"
            >
              {t("manage")} &rarr;
            </Link>
          )}
        </div>
      </div>

      {earned.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-x-2 gap-y-4">
          {earned.map(({ definition }) => {
            const isPinned = pinned.has(definition.id);
            return (
              <li
                key={definition.id}
                className="group relative flex flex-col items-center text-center"
                title={`${definition.description} · +${definition.xp} ${tBadges("xp")}`}
              >
                <BadgeMedal
                  definition={definition}
                  earned
                  className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105"
                />
                {isPinned && (
                  <span
                    className="absolute -top-1 right-2 text-xs text-accent"
                    title={tBadges("pinned")}
                  >
                    <span aria-hidden="true">&#9733;</span>
                    <span className="sr-only">{tBadges("pinned")}</span>
                  </span>
                )}
                <span className="mt-1.5 font-mono text-[10px] leading-tight text-foreground/80">
                  {definition.label}
                </span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-dim">
                  {t(`rarity.${badgeRarity(definition)}`)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="font-mono text-xs text-muted">{t("empty")}</p>
      )}

      {upNext.length > 0 && (
        <div className="mt-5 border-t border-border/60 pt-4">
          <p className="eyebrow mb-3">{t("upNext")}</p>
          <ul className="grid gap-3 sm:grid-cols-3">
            {upNext.map(({ definition, percent }) => (
              <li
                key={definition.id}
                className="well flex items-center gap-3 p-2.5 pr-3.5"
              >
                <BadgeMedal definition={definition} earned={false} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-xs font-medium text-foreground/90">
                    {definition.label}
                  </p>
                  <p className="truncate font-mono text-[10px] text-dim">
                    {definition.description}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div
                      className="hud-bar !h-1.5 flex-1"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-label={definition.label}
                      style={{ "--value": percent } as React.CSSProperties}
                    >
                      <span />
                    </div>
                    <span className="font-mono text-[10px] tabular-nums text-accent">
                      {percent}%
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
