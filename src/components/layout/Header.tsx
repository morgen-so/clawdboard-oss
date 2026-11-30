import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { HeaderNav } from "./HeaderNav";

interface HeaderProps {
  subtitle?: string;
  rightContent?: ReactNode;
  linkHome?: boolean;
}

export function Header({
  subtitle,
  rightContent,
  linkHome = true,
}: HeaderProps) {
  const logo = (
    <span className="flex items-center gap-2">
      <Image src="/logo.png" alt="" width={24} height={36} className="h-9 w-auto drop-shadow-[0_0_10px_rgba(249,166,21,0.35)]" />
      clawdboard
      <span className="animate-blink ml-0.5 text-accent">_</span>
    </span>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          {linkHome ? (
            <Link
              href="/"
              className="flex shrink-0 items-center font-display text-xl font-bold tracking-tight text-foreground"
            >
              {logo}
            </Link>
          ) : (
            <span className="flex shrink-0 items-center font-display text-xl font-bold tracking-tight text-foreground">
              {logo}
            </span>
          )}
          <HeaderNav className="hidden md:flex" />
          {subtitle && (
            <span className="hidden min-w-0 truncate font-mono text-xs text-dim lg:inline-block">
              {`// ${subtitle}`}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <LanguageSwitcher />
          {rightContent}
        </div>
      </div>
      {/* Small screens: the nav gets its own row under the logo. */}
      <HeaderNav className="border-t border-white/[0.04] px-3 py-1.5 md:hidden" />
      <div className="h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" />
    </header>
  );
}
