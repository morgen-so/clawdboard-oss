"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const LINKS = [
  { key: "leaderboard", href: "/", match: (p: string) => p === "/" || p.startsWith("/user") },
  { key: "teams", href: "/teams", match: (p: string) => p.startsWith("/team") || p.startsWith("/my-team") },
  { key: "stats", href: "/stats", match: (p: string) => p.startsWith("/stats") },
] as const;

/** Primary navigation. The current section gets the prompt caret. */
export function HeaderNav({ className = "" }: { className?: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("primary")}
      className={`flex items-center gap-1 font-mono text-xs ${className}`}
    >
      {LINKS.map(({ key, href, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-2.5 py-1.5 transition-colors ${
              active
                ? "bg-accent/10 text-accent"
                : "text-muted hover:bg-surface-hover hover:text-foreground"
            }`}
          >
            <span
              aria-hidden="true"
              className={`mr-1 select-none ${active ? "text-accent" : "text-dim/60"}`}
            >
              {active ? ">" : "/"}
            </span>
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}
