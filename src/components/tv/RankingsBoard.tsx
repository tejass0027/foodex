"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FoodImage } from "@/components/FoodImage";
import { MarketHeader } from "@/components/MarketHeader";
import { RollingPrice } from "@/components/RollingPrice";
import { CrashAlert } from "./CrashAlert";
import { CrashBanner } from "./CrashBanner";
import { Ticker } from "./Ticker";
import { TvLoading, TvShell } from "./TvShell";
import { formatPercent, formatPrice, isCrashActive, priceChange, rankings } from "@/lib/market";
import { usePriceFlash, useMarket, useServerNow } from "@/lib/use-market";
import type { MenuItem } from "@/lib/types";

type Kind = "low" | "high";

/** TV 3: the five best deals and the five hottest dishes right now. */
export function RankingsBoard() {
  const market = useMarket();
  const now = useServerNow(market.serverOffset);
  const { settings } = market;
  const { lowest, highest } = rankings(market.items);
  const crash = isCrashActive(settings, now);

  return (
    <TvShell>
      <CrashAlert active={now ? crash : null} />
      <MarketHeader
        size="tv"
        title="Market Movers"
        settings={settings}
        connection={market.connection}
        now={now}
        preview={market.preview}
      />

      <AnimatePresence initial={false}>
        {crash && settings?.crash_until && (
          <motion.div
            className="shrink-0 overflow-hidden"
            initial={{ height: 0 }}
            animate={{ height: "7.5rem" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <CrashBanner crashUntil={settings.crash_until} now={now} className="h-[7.5rem]" />
          </motion.div>
        )}
      </AnimatePresence>

      {!market.loaded ? (
        <TvLoading />
      ) : (
        <main className="grid min-h-0 flex-1 grid-cols-2 gap-[2rem] px-[3rem] py-[2rem]">
          <RankPanel kind="low" items={lowest} crash={crash} />
          <RankPanel kind="high" items={highest} crash={crash} />
        </main>
      )}

      <Ticker items={market.items} crash={crash} />
    </TvShell>
  );
}

const PANEL = {
  low: {
    title: "Lowest prices now",
    emoji: "💸",
    subtitle: "Biggest discounts on the usual price",
    badge: "Best deal",
    frame: "border-down/35 bg-gradient-to-b from-down/[0.11] via-panel to-panel",
    accent: "text-down",
    glow: "drop-shadow-[0_0_1.6rem_rgb(31_224_138/0.55)]",
  },
  high: {
    title: "Highest prices now",
    emoji: "🔥",
    subtitle: "Most ordered: price climbing",
    badge: "Most wanted",
    frame: "border-up/35 bg-gradient-to-b from-up/[0.11] via-panel to-panel",
    accent: "text-up",
    glow: "drop-shadow-[0_0_1.6rem_rgb(255_77_94/0.55)]",
  },
} as const;

const CRASH_COLORS = {
  frame: "border-up/45 bg-gradient-to-b from-up/[0.16] via-panel to-panel",
  accent: "text-up",
  glow: "drop-shadow-[0_0_1.6rem_rgb(255_77_94/0.55)]",
};

function RankPanel({ kind, items, crash }: { kind: Kind; items: MenuItem[]; crash: boolean }) {
  // During a Market Crash both sides turn red.
  const p = { ...PANEL[kind], ...(crash ? CRASH_COLORS : {}) };
  return (
    <section className={`flex min-h-0 flex-col rounded-[2rem] border p-[1.8rem] ${p.frame}`}>
      <div className="mb-[1.4rem] flex flex-col gap-[0.5rem] px-[0.6rem]">
        <h2
          className={`whitespace-nowrap font-display text-[3.4rem] font-bold uppercase leading-none tracking-[0.02em] ${p.accent} ${p.glow}`}
        >
          {p.title} <span className="drop-shadow-none">{p.emoji}</span>
        </h2>
        <span className="text-[1.6rem] font-medium text-muted">{p.subtitle}</span>
      </div>

      <ol className="grid min-h-0 flex-1 gap-[1rem]" style={{ gridTemplateRows: "repeat(5, minmax(0, 1fr))" }}>
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item, index) => (
            <RankRow key={item.id} item={item} rank={index + 1} kind={kind} crash={crash} />
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}

function RankRow({ item, rank, kind, crash }: { item: MenuItem; rank: number; kind: Kind; crash: boolean }) {
  const p = { ...PANEL[kind], ...(crash ? CRASH_COLORS : {}) };
  const change = priceChange(item);
  const flash = usePriceFlash(item.current_price);
  const first = rank === 1;
  const below = change.amount < 0;
  const deltaText =
    change.direction === "flat"
      ? "At usual price"
      : `${below ? "▼" : "▲"} ${formatPrice(Math.abs(change.amount))} · ${formatPercent(change.percent)} ${below ? "below" : "above"} usual`;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: kind === "low" ? -80 : 80 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 170, damping: 24 }}
      className={`relative flex min-h-0 items-center gap-[1.3rem] overflow-hidden rounded-[1.4rem] border px-[1.4rem] ${
        first
          ? crash
            ? "border-up/60 bg-up/[0.1] shadow-[0_0_2.4rem_rgb(255_77_94/0.18)]"
            : "border-gold/60 bg-gold/[0.07] shadow-[0_0_2.4rem_rgb(246_196_83/0.12)]"
          : crash
            ? "border-up/25 bg-up/[0.05]"
            : "border-line bg-panel-2/80"
      }`}
    >
      <AnimatePresence>
        {flash && (
          <motion.div
            key={`${flash}-${item.current_price}`}
            className={`pointer-events-none absolute inset-0 ${flash === "up" ? "bg-up" : "bg-down"}`}
            initial={{ opacity: 0.25 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
          />
        )}
      </AnimatePresence>

      <span
        className={`tabular flex h-[4.4rem] w-[4.4rem] shrink-0 items-center justify-center rounded-full font-display text-[2.4rem] font-bold ${
          first ? (crash ? "bg-up text-white" : "bg-gold text-ink") : "bg-line text-text"
        }`}
      >
        {rank}
      </span>

      <FoodImage src={item.image_url} name={item.name} className="aspect-square h-[72%] shrink-0 rounded-[1rem]" />

      {first && (
        <span
          className={`absolute right-[1.4rem] top-0 rounded-b-[0.7rem] px-[1rem] py-[0.15rem] font-display text-[1.3rem] font-bold uppercase tracking-[0.1em] ${
            crash ? "bg-up text-white" : "bg-gold text-ink"
          }`}
        >
          {p.badge}
        </span>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-[0.4rem]">
        <span className="truncate font-display text-[2.4rem] font-bold leading-tight">{item.name}</span>
        <span className={`tabular truncate text-[1.6rem] font-semibold ${change.direction === "flat" ? "text-muted" : p.accent}`}>
          {deltaText}
        </span>
      </div>

      <RollingPrice
        value={item.current_price}
        className={`shrink-0 font-display text-[4.3rem] font-bold tracking-tight ${p.accent} ${first ? `mt-[1.4rem] ${p.glow}` : ""}`}
      />
    </motion.li>
  );
}
