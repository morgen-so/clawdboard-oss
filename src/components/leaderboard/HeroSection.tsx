import Image from "next/image";
import { signIn } from "@/lib/auth";
import { CopyIconButton } from "./CopyIconButton";
import { getLocale, getTranslations } from "next-intl/server";
import { formatUsdCompact, formatTokensCompact } from "@/lib/format";

interface HeroSectionProps {
  vibeCoderCount: number;
  totalCost: string;
  totalTokens: number;
  topWeeklyCost: number;
  longestStreak: number;
}

export async function HeroSection({
  vibeCoderCount,
  totalCost,
  totalTokens,
  topWeeklyCost,
  longestStreak,
}: HeroSectionProps) {
  const t = await getTranslations("leaderboard");
  const locale = await getLocale();

  const stats = [
    { value: formatUsdCompact(parseFloat(totalCost)), label: t("heroTotalSpent"), lit: true },
    { value: formatTokensCompact(totalTokens), label: t("heroTokens"), lit: false },
    { value: `${longestStreak}d`, label: t("heroLongestStreak"), lit: false },
  ];

  return (
    <div className="panel-accent relative mb-6 overflow-hidden p-6 sm:p-8">
      {/* The mascot, coming in hot from the right. Decorative. */}
      <Image
        src="/logo.png"
        alt=""
        width={409}
        height={343}
        priority
        className="pointer-events-none absolute -right-6 -top-2 hidden w-56 select-none opacity-90 drop-shadow-[0_0_40px_rgba(249,166,21,0.35)] [image-rendering:pixelated] md:block lg:right-4 lg:w-64"
      />

      <div className="relative md:max-w-[70%]">
        {vibeCoderCount > 0 && (
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-black/30 px-3 py-1 font-mono text-[11px] text-accent-bright">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
            </span>
            {t("vibeCodersOnBoard", { count: vibeCoderCount.toLocaleString(locale) })}
          </p>
        )}

        {/* Headline — data-driven, surfaces extremes */}
        <h1 className="mb-3 font-display text-2xl font-extrabold leading-[1.15] tracking-tight text-foreground text-balance sm:text-3xl md:text-[2.125rem]">
          {t.rich("heroHeadline", {
            topCost: formatUsdCompact(topWeeklyCost),
            hl: (chunks) => <span className="text-marigold">{chunks}</span>,
          })}
        </h1>
        <p className="mb-6 max-w-2xl font-mono text-sm leading-relaxed text-muted">
          {t("heroDescription")}
        </p>
      </div>

      {/* Social proof stats — extremes, not averages */}
      <dl className="relative mb-5 grid grid-cols-3 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="well p-3 text-center">
            <dd
              className={`font-display text-lg font-extrabold tabular-nums sm:text-2xl ${
                stat.lit ? "text-marigold" : "text-foreground"
              }`}
            >
              {stat.value}
            </dd>
            <dt className="eyebrow mt-1">{stat.label}</dt>
          </div>
        ))}
      </dl>

      {/* CTA section */}
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Primary: GitHub sign-in */}
        <form
          action={async () => {
            "use server";
            await signIn("github");
          }}
        >
          <button
            type="submit"
            className="btn-primary inline-flex w-full items-center justify-center gap-2.5 rounded-md px-5 py-2.5 font-mono text-sm font-semibold sm:w-auto"
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
            {t("heroSignIn")}
          </button>
        </form>

        {/* Secondary: CLI command */}
        <div className="flex items-center gap-2 rounded-md border border-white/[0.08] bg-black/40 px-3 py-2.5 text-xs">
          <span className="select-none text-accent/60">$</span>
          <code className="font-mono text-foreground/80">npx clawdboard auth</code>
          <CopyIconButton text="npx clawdboard auth" />
        </div>

        {/* Privacy one-liner */}
        <p className="font-mono text-[11px] text-muted sm:ml-auto sm:max-w-[240px] sm:text-right">
          <span className="mr-1.5 text-success">&#10003;</span>
          {t("heroPrivacy")}
        </p>
      </div>
    </div>
  );
}
