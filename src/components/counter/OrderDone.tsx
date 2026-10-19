"use client";

import { Modal } from "@/components/Modal";
import { Receipt } from "@/components/Receipt";
import { formatMoney } from "@/lib/market";
import type { Order } from "@/lib/types";

/** After an order: big token number, the bill, and print / new order buttons. */
export function OrderDone({ order, onNewOrder }: { order: Order | null; onNewOrder: () => void }) {
  return (
    <Modal open={order !== null} onClose={onNewOrder} className="max-w-3xl">
      {order && (
        <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
          <div className="flex flex-col">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-down/15 px-3 py-1 text-sm font-semibold text-down">
              ✓ Order placed
            </span>
            <span className="mt-8 text-sm font-semibold uppercase tracking-[0.25em] text-muted">Token number</span>
            <span className="tabular font-display text-[7rem] font-bold leading-none text-gold drop-shadow-[0_0_2.5rem_rgb(246_196_83/0.35)]">
              {order.token}
            </span>
            <span className="mt-4 text-muted">
              Total paid <b className="tabular font-display text-xl text-text">{formatMoney(order.total)}</b>
            </span>
            <p className="mt-2 text-sm text-muted">Give the customer this token. The kitchen screen shows it now.</p>

            <div className="mt-auto grid grid-cols-2 gap-3 pt-8">
              <button
                onClick={() => window.print()}
                className="h-16 rounded-2xl border border-line-strong font-display text-lg font-semibold transition hover:bg-line"
              >
                🖨 Print bill
              </button>
              <button
                onClick={onNewOrder}
                autoFocus
                className="h-16 rounded-2xl bg-gold font-display text-lg font-bold text-ink transition hover:brightness-110"
              >
                New order
              </button>
            </div>
          </div>
          <div className="hidden justify-center rounded-2xl bg-ink/60 p-4 md:flex">
            <div className="shadow-2xl">
              <Receipt order={order} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
