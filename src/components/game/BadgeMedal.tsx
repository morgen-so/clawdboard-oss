import { useId } from "react";
import {
  badgeRarity,
  type BadgeDefinition,
  type BadgeGroup,
  type BadgeRarity,
} from "@/lib/badges";

// ─── Badge medals ────────────────────────────────────────────────────────────
// Every badge is the same hexagonal medal: the metal says how rare it is, the
// glyph says what it's for, and the tag is the number you hit. Drawn inline so
// they inherit nothing from the network and render in server components.

const METALS: Record<BadgeRarity, { from: string; to: string; glow: string }> = {
  common: { from: "#92400e", to: "#f59e0b", glow: "rgba(217,119,6,0.35)" },
  uncommon: { from: "#71717a", to: "#f4f4f5", glow: "rgba(212,212,216,0.3)" },
  rare: { from: "#F9A615", to: "#FFE9A8", glow: "rgba(249,166,21,0.5)" },
  epic: { from: "#7c3aed", to: "#f0abfc", glow: "rgba(168,85,247,0.5)" },
  legendary: { from: "#F9A615", to: "#22d3ee", glow: "rgba(244,63,94,0.5)" },
};

/** 24x24 stroke glyphs, one per badge group. */
const GLYPHS: Record<BadgeGroup, React.ReactNode> = {
  // coin
  spend: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M14.5 9.5c-.4-.9-1.3-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.1-.6-2.5-1.5M12 6.5v11" />
    </>
  ),
  // flame
  streak: (
    <path d="M12 21c-3.6 0-6-2.6-6-5.8 0-3.7 3.6-5.4 3.6-9.2 0 0 2.2 1.7 2.4 4.8 1-1.3 1.7-3 1.7-4.8 3.2 2.5 4.3 5.5 4.3 8.2 0 4-2.7 6.8-6 6.8z" />
  ),
  // trophy
  rank: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
    </>
  ),
  // calendar
  "days-active": (
    <>
      <rect x="4" y="6" width="16" height="14" rx="2" />
      <path d="M4 10h16M8 4v4M16 4v4" />
    </>
  ),
  // lightning bolt
  "daily-spend": <path d="M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z" />,
  // chip
  "daily-tokens": (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M10 4v3M14 4v3M10 17v3M14 17v3M4 10h3M4 14h3M17 10h3M17 14h3" />
    </>
  ),
  // stacked coins
  "monthly-spend": (
    <>
      <ellipse cx="12" cy="7" rx="7" ry="3" />
      <path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
    </>
  ),
  // calendar with a tick
  "monthly-days": (
    <>
      <rect x="4" y="6" width="16" height="14" rx="2" />
      <path d="M4 10h16M8 4v4M16 4v4M9 15l2 2 4-4" />
    </>
  ),
  // star
  "perfect-month": (
    <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9L12 3.5z" />
  ),
  // service bell
  orders: (
    <>
      <path d="M4 17h16M5.5 17a6.5 6.5 0 0 1 13 0M12 10.5V8M10 8h4M3 20h18" />
    </>
  ),
};

function compact(n: number): string {
  if (n >= 1_000_000) return `${n / 1_000_000}M`;
  if (n >= 1_000) return `${n / 1_000}K`;
  return String(n);
}

/** The number on the medal: "$1K", "30d", "#1", "10M". */
function medalTag(definition: BadgeDefinition): string {
  const { group, threshold, id } = definition;
  switch (group) {
    case "spend":
    case "daily-spend":
    case "monthly-spend":
      return `$${compact(threshold)}`;
    case "streak":
    case "days-active":
    case "monthly-days":
      return `${threshold}d`;
    case "rank":
      if (id === "rank-1") return "#1";
      if (id === "rank-top3") return "TOP3";
      return `${threshold}%`;
    case "daily-tokens":
      return compact(threshold);
    case "perfect-month":
      return "28+";
    case "orders":
      return `×${threshold}`;
  }
}

const HEX = "M32 3 57 17.5v29L32 61 7 46.5v-29L32 3z";
const HEX_INNER = "M32 9 51.8 20.5v23L32 55 12.2 43.5v-23L32 9z";

interface BadgeMedalProps {
  definition: BadgeDefinition;
  earned: boolean;
  /** Rendered width in px; height follows the 64:64 viewBox. */
  size?: number;
  className?: string;
}

export function BadgeMedal({
  definition,
  earned,
  size = 56,
  className = "",
}: BadgeMedalProps) {
  const uid = useId();
  const rarity = badgeRarity(definition);
  const metal = METALS[rarity];
  const gradientId = `medal-${uid}`;
  const tag = medalTag(definition);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      style={
        earned ? { filter: `drop-shadow(0 0 7px ${metal.glow})` } : undefined
      }
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.to} />
          {rarity === "legendary" && <stop offset="0.35" stopColor="#F9A615" />}
          {rarity === "legendary" && <stop offset="0.65" stopColor="#f43f5e" />}
          <stop offset="1" stopColor={rarity === "legendary" ? "#a855f7" : metal.from} />
        </linearGradient>
      </defs>

      {earned ? (
        <>
          <path d={HEX} fill={`url(#${gradientId})`} />
          <path d={HEX_INNER} fill="#0c0c0f" fillOpacity="0.88" />
          <path d={HEX_INNER} fill={`url(#${gradientId})`} fillOpacity="0.14" />
        </>
      ) : (
        <>
          <path
            d={HEX}
            fill="rgba(255,255,255,0.02)"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        </>
      )}

      <g
        transform="translate(21 13) scale(0.92)"
        fill="none"
        stroke={earned ? `url(#${gradientId})` : "rgba(255,255,255,0.22)"}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {GLYPHS[definition.group]}
      </g>

      <text
        x="32"
        y="48"
        textAnchor="middle"
        fontFamily="var(--font-fira-code), ui-monospace, monospace"
        fontSize={tag.length > 3 ? 9 : 11}
        fontWeight="700"
        fill={earned ? "#fafafa" : "rgba(255,255,255,0.28)"}
      >
        {tag}
      </text>
    </svg>
  );
}
