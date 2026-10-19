"use client";

import { Modal } from "@/components/Modal";
import { formatMoney, formatPrice } from "@/lib/market";
import type { MenuItem } from "@/lib/types";

export type LockedLine = { id: string; name: string; qty: number; price: number };

type Props = {
  open: boolean;
  lines: LockedLine[];
  items: Map<string, MenuItem>;
  gstPercent: number;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onRefresh: () => void;
  onConfirm: () => void;
};

/**
 * Shows the exact prices the customer will pay. If a price moves while this is
 * open, the order can't be placed until the cashier refreshes and tells the customer.
 */
export function ConfirmDialog({ open, lines, items, gstPercent, busy, error, onBack, onRefresh, onConfirm }: Props) {
  const moved = lines.filter((l) => {
    const live = items.get(l.id)?.current_price;
    return live !== undefined && live !== l.price;
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const gst = Math.round(subtotal * gstPercent) / 100;
  const total = subtotal + gst;
  const needsRefresh = moved.length > 0 || error?.startsWith("Prices changed");

  return (
    <Modal open={open} onClose={busy ? undefined : onBack} className="max-w-xl">
      <div className="p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold">Confirm with the customer</h2>
        <p className="mt-1 text-sm text-muted">These prices are locked in when you tap Place order.</p>

        <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-ink/60">
          {lines.map((l) => {
            const live = items.get(l.id)?.current_price;
            const changed = live !== undefined && live !== l.price;
            return (
              <div key={l.id} className={`flex items-center gap-4 px-4 py-3 ${changed ? "bg-gold/10" : ""}`}>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{l.name}</div>
                  <div className="tabular text-sm text-muted">
                    {l.qty} × {formatPrice(l.price)}
                    {changed && (
                      <span className="ml-2 font-semibold text-gold">
                        now {formatPrice(live!)} {live! > l.price ? "▲" : "▼"}
                      </span>
                    )}
                  </div>
                </div>
                <span className="tabular font-display text-lg font-bold">{formatMoney(l.price * l.qty)}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 space-y-1.5 px-1">
          <div className="flex justify-between text-sm text-muted">
            <span>Subtotal</span>
            <span className="tabular">{formatMoney(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm text-muted">
            <span>GST {gstPercent}%</span>
            <span className="tabular">{formatMoney(gst)}</span>
          </div>
          <div className="flex items-baseline justify-between pt-2">
            <span className="font-display text-xl font-bold">Customer pays</span>
            <span className="tabular font-display text-4xl font-bold text-gold">{formatMoney(total)}</span>
          </div>
        </div>

        {needsRefresh ? (
          <p className="mt-5 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-medium text-gold">
            A price just moved because someone else ordered or a timer ran out. Tap <b>Use new prices</b> and tell the customer the
            new total.
          </p>
        ) : (
          error && <p className="mt-5 rounded-xl bg-up/10 px-4 py-3 text-sm font-medium text-up">{error}</p>
        )}

        <div className="mt-6 grid grid-cols-[1fr_2fr] gap-3">
          <button
            onClick={onBack}
            disabled={busy}
            className="h-16 rounded-2xl border border-line-strong font-display text-lg font-semibold text-muted transition hover:bg-line hover:text-text disabled:opacity-40"
          >
            Back
          </button>
          {needsRefresh ? (
            <button
              onClick={onRefresh}
              className="h-16 rounded-2xl border-2 border-gold font-display text-lg font-bold text-gold transition hover:bg-gold/10"
            >
              Use new prices
            </button>
          ) : (
            <button
              onClick={onConfirm}
              disabled={busy}
              autoFocus
              className="h-16 rounded-2xl bg-gold font-display text-xl font-bold text-ink shadow-[0_0.6rem_2rem_rgb(246_196_83/0.25)] transition hover:brightness-110 disabled:opacity-60"
            >
              {busy ? "Placing order…" : `Place order · ${formatMoney(total)}`}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
