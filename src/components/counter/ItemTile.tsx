"use client";

import { FoodImage } from "@/components/FoodImage";
import { RollingPrice } from "@/components/RollingPrice";
import { formatPercent, priceChange } from "@/lib/market";
import { usePriceFlash } from "@/lib/use-market";
import type { MenuItem } from "@/lib/types";

/** Big tap target on the counter: tap to add one to the order. */
export function ItemTile({ item, quantity, onAdd }: { item: MenuItem; quantity: number; onAdd: () => void }) {
  const change = priceChange(item);
  const flash = usePriceFlash(item.current_price);
  const tone = change.direction === "up" ? "text-up" : change.direction === "down" ? "text-down" : "text-text";

  return (
    <button
      type="button"
      onClick={onAdd}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-panel p-2 text-left transition duration-300 active:scale-[0.97] ${
        quantity > 0 ? "border-gold/70 shadow-[0_0_0_1px_rgb(246_196_83/0.4)]" : "border-line hover:border-line-strong"
      } ${flash === "up" ? "!border-up" : flash === "down" ? "!border-down" : ""}`}
    >
      <FoodImage src={item.image_url} name={item.name} className="aspect-[16/10] w-full rounded-xl" />
      {quantity > 0 && (
        <span className="tabular absolute right-3 top-3 flex h-9 min-w-9 items-center justify-center rounded-full bg-gold px-2 font-display text-lg font-bold text-ink shadow-lg">
          {quantity}
        </span>
      )}
      <div className="flex flex-1 flex-col px-1.5 pb-1 pt-2.5">
        <span className="line-clamp-2 text-[15px] font-semibold leading-snug">{item.name}</span>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <RollingPrice value={item.current_price} className={`font-display text-2xl font-bold ${tone}`} />
          <span
            className={`tabular rounded-md px-1.5 py-0.5 text-xs font-bold ${
              change.direction === "up"
                ? "bg-up/15 text-up"
                : change.direction === "down"
                  ? "bg-down/15 text-down"
                  : "bg-line text-muted"
            }`}
          >
            {change.direction === "up" ? "▲" : change.direction === "down" ? "▼" : "■"} {formatPercent(change.percent)}
          </span>
        </div>
      </div>
    </button>
  );
}
