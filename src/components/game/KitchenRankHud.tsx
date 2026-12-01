import { useTranslations } from "next-intl";
import { KitchenRankIcon } from "@/components/icons/KitchenRankIcons";
import type { KitchenRank, XpProgress } from "@/lib/kitchen-rank";

/** Kitchen rank as a chip: icon, title, and any stars held above Master Chef. */
export function RankChip({
  rank,
  size = "sm",
}: {
  rank: KitchenRank;
  size?: "sm" | "md";
}) {
  const sm = size === "sm";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-current/25 bg-current/[0.07] font-mono font-semibold ${rank.color} ${
        sm ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <KitchenRankIcon tier={rank.tier} className={sm ? "h-3 w-3" : "h-4 w-4"} />
      {rank.title}
      {rank.stars > 0 && (
        <span aria-hidden="true" className="tracking-tight">
          {"★".repeat(rank.stars)}
        </span>
      )}
    </span>
  );
}

/** Segmented XP bar towards the next kitchen rank, with the numbers under it. */
export function XpBar({
  totalXp,
  progress,
  className = "",
}: {
  totalXp: number;
  progress: XpProgress;
  className?: string;
}) {
  const t = useTranslations("badges");
  const toGo = progress.next ? progress.next.minXp - totalXp : 0;

  return (
    <div className={className}>
      <div
        className="hud-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label={t("progress")}
        style={{ "--value": progress.percent } as React.CSSProperties}
      >
        <span />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 font-mono text-[10px] text-dim">
        <span className="tabular-nums text-accent/90">
          {t("totalXp", { count: totalXp })}
        </span>
        <span className="truncate">
          {progress.next
            ? t("nextRank", { title: progress.next.title, xp: toGo })
            : t("maxRank")}
        </span>
      </div>
    </div>
  );
}
