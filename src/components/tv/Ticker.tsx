import { formatPercent, formatPrice, priceChange, sortForMenu } from "@/lib/market";
import type { MenuItem } from "@/lib/types";

/** Stock-exchange style ticker tape with every dish. */
export function Ticker({ items, crash = false }: { items: MenuItem[]; crash?: boolean }) {
  const list = sortForMenu(items.filter((i) => i.is_active));
  const entries = list.map((item) => {
    const c = priceChange(item);
    const color = crash || c.direction === "up" ? "text-up" : c.direction === "down" ? "text-down" : "text-muted";
    return (
      <span key={item.id} className="flex shrink-0 items-center gap-[0.9rem] px-[2.4rem]">
        <span className="font-semibold uppercase tracking-[0.04em] text-text">{item.name}</span>
        <span className={`tabular font-display font-bold ${crash ? "text-up" : "text-text"}`}>{formatPrice(item.current_price)}</span>
        <span className={`tabular font-display font-bold ${color}`}>
          {c.direction === "up" ? "▲" : c.direction === "down" ? "▼" : "■"} {formatPercent(c.percent)}
        </span>
        <span className="ml-[1.5rem] text-faint">|</span>
      </span>
    );
  });

  return (
    <div className="flex h-[5.5rem] shrink-0 items-stretch border-t border-line bg-panel text-[1.9rem]">
      <span
        className={`z-10 flex shrink-0 items-center gap-[0.8rem] px-[2rem] font-display font-bold uppercase tracking-[0.1em] ${
          crash ? "bg-up text-white" : "bg-gold text-ink"
        }`}
      >
        <span className={`h-[0.8rem] w-[0.8rem] animate-live rounded-full ${crash ? "bg-white" : "bg-ink"}`} />
        {crash ? "Crash prices" : "FoodEx Live"}
      </span>
      <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
        {list.length > 0 && (
          <div
            className="flex w-max animate-ticker"
            style={{ ["--ticker-duration" as string]: `${Math.max(30, list.length * 6)}s` }}
          >
            {/* Two copies so the tape loops seamlessly */}
            <div className="flex">{entries}</div>
            <div className="flex" aria-hidden>
              {entries}
            </div>
          </div>
        )}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[4rem] bg-gradient-to-r from-panel to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[4rem] bg-gradient-to-l from-panel to-transparent" />
      </div>
    </div>
  );
}
