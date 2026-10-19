"use client";

import { AnimatePresence, motion } from "framer-motion";
import { formatMoney, formatPrice } from "@/lib/market";
import type { MenuItem } from "@/lib/types";

export type CartLine = { id: string; qty: number };

type Props = {
  lines: CartLine[];
  items: Map<string, MenuItem>;
  gstPercent: number;
  onQty: (id: string, qty: number) => void;
  onClear: () => void;
  onReview: () => void;
};

export function cartTotals(lines: CartLine[], items: Map<string, MenuItem>, gstPercent: number) {
  const subtotal = lines.reduce((sum, l) => sum + (items.get(l.id)?.current_price ?? 0) * l.qty, 0);
  const gst = Math.round(subtotal * gstPercent) / 100;
  return { subtotal, gst, total: subtotal + gst, count: lines.reduce((n, l) => n + l.qty, 0) };
}

/** Right-hand panel of the counter: the order being built, with live prices. */
export function CartPanel({ lines, items, gstPercent, onQty, onClear, onReview }: Props) {
  const totals = cartTotals(lines, items, gstPercent);
  const unavailable = lines.some((l) => !items.get(l.id)?.is_active);

  return (
    <aside className="flex flex-col rounded-3xl border border-line bg-panel lg:min-h-0">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <h2 className="font-display text-xl font-bold">Current order</h2>
          <p className="text-sm text-muted">
            {totals.count === 0 ? "Tap a dish to add it" : `${totals.count} item${totals.count === 1 ? "" : "s"} · live prices`}
          </p>
        </div>
        {lines.length > 0 && (
          <button onClick={onClear} className="rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-line hover:text-text">
            Clear
          </button>
        )}
      </div>

      <div className="no-scrollbar max-h-[50vh] flex-1 overflow-y-auto px-3 py-2 lg:max-h-none lg:min-h-0">
        {lines.length === 0 && (
          <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center text-muted">
            <span className="text-4xl opacity-60">🧾</span>
            <span className="text-sm">No items yet</span>
          </div>
        )}
        <AnimatePresence initial={false}>
          {lines.map((line) => {
            const item = items.get(line.id);
            const price = item?.current_price ?? 0;
            return (
              <motion.div
                key={line.id}
                layout
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24, height: 0 }}
                className="flex items-center gap-3 border-b border-line/60 px-2 py-3 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{item?.name ?? "Removed dish"}</div>
                  <div className="tabular text-sm text-muted">
                    {item?.is_active ? `${formatPrice(price)} each` : <span className="text-up">Not available</span>}
                  </div>
                </div>
                <div className="flex items-center rounded-xl border border-line-strong bg-ink">
                  <QtyButton label="−" onClick={() => onQty(line.id, line.qty - 1)} />
                  <span className="tabular w-8 text-center font-display text-lg font-bold">{line.qty}</span>
                  <QtyButton label="+" onClick={() => onQty(line.id, line.qty + 1)} disabled={line.qty >= 99} />
                </div>
                <span className="tabular w-20 text-right font-display font-bold">{formatPrice(price * line.qty)}</span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <div className="space-y-1.5 border-t border-line px-5 pb-5 pt-4">
        <TotalRow label="Subtotal" value={formatMoney(totals.subtotal)} />
        <TotalRow label={`GST ${gstPercent}%`} value={formatMoney(totals.gst)} />
        <div className="flex items-baseline justify-between pt-2">
          <span className="font-display text-lg font-bold">Total</span>
          <span className="tabular font-display text-3xl font-bold text-gold">{formatMoney(totals.total)}</span>
        </div>
        <button
          onClick={onReview}
          disabled={lines.length === 0 || unavailable}
          className="mt-3 h-16 w-full rounded-2xl bg-gold font-display text-xl font-bold text-ink shadow-[0_0.6rem_2rem_rgb(246_196_83/0.25)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
        >
          {unavailable ? "Remove unavailable dishes" : "Review & place order"}
        </button>
      </div>
    </aside>
  );
}

function QtyButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-11 w-11 rounded-xl font-display text-2xl font-bold text-text transition hover:bg-line active:bg-line-strong disabled:opacity-30"
      aria-label={label === "+" ? "Add one" : "Remove one"}
    >
      {label}
    </button>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm text-muted">
      <span>{label}</span>
      <span className="tabular">{value}</span>
    </div>
  );
}
