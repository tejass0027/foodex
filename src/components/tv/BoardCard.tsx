"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FoodImage } from "@/components/FoodImage";
import { RollingPrice } from "@/components/RollingPrice";
import { Sparkline } from "@/components/Sparkline";
import { DropCountdown } from "./DropCountdown";
import { formatPercent, formatPrice, priceChange } from "@/lib/market";
import { usePriceFlash } from "@/lib/use-market";
import type { MarketSettings, MenuItem, PricePoint } from "@/lib/types";

type Props = {
  item: MenuItem;
  settings: MarketSettings | null;
  now: number;
  history: PricePoint[];
  layout?: CardLayout;
  /** Gold category tag on the photo, for grids without category rows. */
  showCategory?: boolean;
  /** Market Crash: the whole card turns red. */
  crash?: boolean;
};

/**
 * "large": photo on top (up to 6 per screen).
 * "compact" / "narrow" / "dense": photo beside the text for 3×3, 4×3 and 4×4 grids,
 * where a photo on top would leave no room for the price.
 */
export type CardLayout = "large" | "compact" | "narrow" | "dense";

const SIDE_STYLES = {
  compact: { image: "h-full w-[36%]", name: "line-clamp-2 text-[2.2rem]", price: "text-[4.6rem]", countdown: "text-[1.5rem]", gap: "gap-[1.3rem] p-[1rem]" },
  narrow: { image: "h-full w-[38%]", name: "line-clamp-2 text-[2rem]", price: "text-[4.2rem]", countdown: "text-[1.4rem]", gap: "gap-[1.1rem] p-[0.9rem]" },
  dense: { image: "h-full w-[33%]", name: "line-clamp-2 text-[1.75rem]", price: "text-[3.5rem]", countdown: "text-[1.35rem]", gap: "gap-[1rem] p-[0.8rem]" },
} as const;

/** One dish on the TV 1 / TV 2 price board. Text scales with the card width. */
export function BoardCard({ item, settings, now, history, layout = "large", showCategory = false, crash = false }: Props) {
  const change = priceChange(item);
  const flash = usePriceFlash(item.current_price);
  const tone = crash ? "text-up" : change.direction === "up" ? "text-up" : change.direction === "down" ? "text-down" : "text-text";
  const glow =
    crash || change.direction === "up"
      ? "drop-shadow-[0_0_1.4rem_rgb(255_77_94/0.45)]"
      : change.direction === "down"
        ? "drop-shadow-[0_0_1.4rem_rgb(31_224_138/0.45)]"
        : "";
  const frame = `relative flex min-h-0 overflow-hidden rounded-[1.6rem] border transition-colors duration-700 ${
    crash
      ? "border-up/60 bg-gradient-to-br from-up/[0.16] via-panel to-panel shadow-[0_0_2rem_rgb(255_77_94/0.15)]"
      : `bg-panel ${flash === "up" ? "border-up/70" : flash === "down" ? "border-down/70" : "border-line"}`
  }`;
  const tag = crash ? "text-up" : "text-gold";

  if (layout !== "large") {
    const s = SIDE_STYLES[layout];
    return (
      <div className={`${frame} items-center ${s.gap}`}>
        <FlashOverlay flash={flash} price={item.current_price} />
        <div className={`relative ${s.image} shrink-0`}>
          <FoodImage src={item.image_url} name={item.name} className="h-full w-full rounded-[1rem]" />
          {showCategory && (
            <span className={`absolute inset-x-[0.5rem] bottom-[0.5rem] rounded-[0.7rem] bg-ink/85 px-[0.5rem] py-[0.2rem] text-center text-[1.05rem] font-bold uppercase leading-[1.15] tracking-[0.04em] ${tag} backdrop-blur`}>
              {item.category}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-[0.5rem]">
          <h2 className={`${s.name} font-display font-bold leading-[1.08] tracking-tight`}>{item.name}</h2>
          {layout === "compact" && (
            <div className="flex items-center justify-between gap-[0.8rem]">
              <RollingPrice value={item.current_price} className={`shrink-0 font-display ${s.price} font-bold tracking-tight ${tone} ${glow}`} />
              <CompactChange change={change} red={crash} />
            </div>
          )}
          {layout !== "compact" && (
            <RollingPrice value={item.current_price} className={`font-display ${s.price} font-bold tracking-tight ${tone} ${glow}`} />
          )}
          {layout === "narrow" && <InlineChange change={change} red={crash} />}
          {layout === "dense" ? (
            <div className={`flex items-center justify-between gap-[0.6rem] ${s.countdown}`}>
              <InlineChange change={change} red={crash} className="text-[1em]" />
              <DropCountdown item={item} settings={settings} now={now} short red={crash} />
            </div>
          ) : (
            <DropCountdown item={item} settings={settings} now={now} className={s.countdown} red={crash} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`@container ${frame} flex-col p-[1.1rem]`}>
      <FlashOverlay flash={flash} price={item.current_price} />

      <div className="relative min-h-0 flex-1">
        <FoodImage src={item.image_url} name={item.name} className="h-full w-full rounded-[1.1rem]" />
        <span className="absolute left-[0.9rem] top-[0.9rem] rounded-full bg-ink/75 px-[0.9rem] py-[0.3rem] text-[clamp(1.2rem,3.2cqw,1.6rem)] font-semibold uppercase tracking-[0.08em] text-text/90 backdrop-blur">
          {item.category}
        </span>
        <ChangePill change={change} red={crash} />
      </div>

      <div className="flex flex-col gap-[0.5rem] px-[0.4rem] pt-[0.9rem]">
        <h2 className="truncate font-display text-[clamp(1.9rem,6.4cqw,3.4rem)] font-bold leading-tight tracking-tight">
          {item.name}
        </h2>
        <div className="flex items-center gap-[1.2rem]">
          <RollingPrice
            value={item.current_price}
            className={`shrink-0 font-display text-[clamp(4.2rem,16cqw,8.6rem)] font-bold tracking-tight ${tone} ${glow}`}
          />
          <Sparkline points={history} red={crash} className="h-[clamp(2.6rem,9cqw,4.6rem)] min-w-0 flex-1 opacity-80" />
          <span className="shrink-0 text-right text-[clamp(1.4rem,4cqw,2rem)] font-medium leading-[1.15] text-muted">
            usual
            <br />
            <span className="tabular font-display font-semibold text-text/85">{formatPrice(item.base_price)}</span>
          </span>
        </div>
        <DropCountdown item={item} settings={settings} now={now} className="text-[clamp(1.5rem,4.3cqw,2.2rem)]" red={crash} />
      </div>
    </div>
  );
}

function FlashOverlay({ flash, price }: { flash: "up" | "down" | null; price: number }) {
  return (
    <AnimatePresence>
      {flash && (
        <motion.div
          key={`${flash}-${price}`}
          className={`pointer-events-none absolute inset-0 z-10 ${flash === "up" ? "bg-up" : "bg-down"}`}
          initial={{ opacity: 0.28 }}
          animate={{ opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      )}
    </AnimatePresence>
  );
}

/** Two-line change badge for compact cards: "▲ ₹15" over "12.5%". */
function CompactChange({ change, red }: { change: ReturnType<typeof priceChange>; red?: boolean }) {
  const { direction, amount, percent } = change;
  if (direction === "flat") {
    return <span className="shrink-0 text-right text-[1.5rem] font-semibold leading-tight text-muted">At usual<br />price</span>;
  }
  const style = red || direction === "up" ? "bg-up text-white" : "bg-down text-ink";
  return (
    <span className={`tabular shrink-0 rounded-[0.9rem] px-[0.8rem] py-[0.35rem] text-right font-display text-[1.7rem] font-bold leading-[1.15] ${style}`}>
      {direction === "up" ? "▲" : "▼"} {formatPrice(Math.abs(amount))}
      <br />
      <span className="opacity-85">{formatPercent(percent)}</span>
    </span>
  );
}

/** One-line change for the slimmest cards: "▲ ₹15 · 12.5%". */
function InlineChange({
  change,
  red,
  className = "text-[1.5rem]",
}: {
  change: ReturnType<typeof priceChange>;
  red?: boolean;
  className?: string;
}) {
  const { direction, amount, percent } = change;
  if (direction === "flat") return <span className={`whitespace-nowrap font-semibold text-muted ${className}`}>At usual price</span>;
  return (
    <span className={`tabular whitespace-nowrap font-display font-bold ${red || direction === "up" ? "text-up" : "text-down"} ${className}`}>
      {direction === "up" ? "▲" : "▼"} {formatPrice(Math.abs(amount))} · {formatPercent(percent)}
    </span>
  );
}

function ChangePill({ change, red }: { change: ReturnType<typeof priceChange>; red?: boolean }) {
  const { direction, amount, percent } = change;
  const style =
    red || direction === "up"
      ? "bg-up text-white shadow-[0_0_1.6rem_rgb(255_77_94/0.55)]"
      : direction === "down"
        ? "bg-down text-ink shadow-[0_0_1.6rem_rgb(31_224_138/0.5)]"
        : "bg-ink/75 text-text/80 backdrop-blur";
  return (
    <span
      className={`tabular absolute right-[0.9rem] top-[0.9rem] flex items-center gap-[0.4em] rounded-full px-[0.8em] py-[0.25em] font-display text-[clamp(1.5rem,4.6cqw,2.4rem)] font-bold ${style}`}
    >
      {direction === "flat" ? (
        "At usual price"
      ) : (
        <>
          <span className="text-[0.8em]">{direction === "up" ? "▲" : "▼"}</span>
          {formatPrice(Math.abs(amount))}
          <span className="opacity-80">· {formatPercent(percent)}</span>
        </>
      )}
    </span>
  );
}
