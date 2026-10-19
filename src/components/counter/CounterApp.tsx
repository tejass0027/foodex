"use client";

import { useMemo, useState } from "react";
import { MarketHeader } from "@/components/MarketHeader";
import { Receipt } from "@/components/Receipt";
import { LogoutButton } from "@/components/LogoutButton";
import { CartPanel, type CartLine } from "./CartPanel";
import { ConfirmDialog, type LockedLine } from "./ConfirmDialog";
import { ItemTile } from "./ItemTile";
import { OrderDone } from "./OrderDone";
import { sortForMenu } from "@/lib/market";
import { api, ApiError } from "@/lib/client-api";
import { getPreviewMarket, PriceChangedError } from "@/lib/preview";
import { useMarket, useServerNow } from "@/lib/use-market";
import type { MenuItem, Order } from "@/lib/types";

const ALL = "All";

/** Counter / cashier screen. */
export function CounterApp() {
  const market = useMarket();
  const now = useServerNow(market.serverOffset);
  const gstPercent = market.settings?.gst_percent ?? 5;

  const [category, setCategory] = useState(ALL);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [locked, setLocked] = useState<LockedLine[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Order | null>(null);

  const menu = useMemo(() => sortForMenu(market.items.filter((i) => i.is_active)), [market.items]);
  const byId = useMemo(() => new Map<string, MenuItem>(market.items.map((i) => [i.id, i])), [market.items]);
  const categories = useMemo(() => [ALL, ...new Set(menu.map((i) => i.category))], [menu]);
  const shown = category === ALL ? menu : menu.filter((i) => i.category === category);

  function setQty(id: string, qty: number) {
    setCart((lines) =>
      qty <= 0
        ? lines.filter((l) => l.id !== id)
        : lines.some((l) => l.id === id)
          ? lines.map((l) => (l.id === id ? { ...l, qty: Math.min(qty, 99) } : l))
          : [...lines, { id, qty }],
    );
  }

  function lockPrices() {
    setError(null);
    setLocked(
      cart.map((l) => {
        const item = byId.get(l.id)!;
        return { id: l.id, name: item.name, qty: l.qty, price: item.current_price };
      }),
    );
  }

  async function placeOrder() {
    if (!locked) return;
    setBusy(true);
    setError(null);
    const lines = locked.map((l) => ({ item_id: l.id, quantity: l.qty, expected_price: l.price }));
    try {
      let order: Order;
      if (market.preview) {
        order = getPreviewMarket().sell(lines);
      } else {
        order = (await api<{ order: Order }>("/api/orders", { body: { lines } })).order;
      }
      setPlaced(order);
      setLocked(null);
      setCart([]);
    } catch (err) {
      if (err instanceof PriceChangedError || (err instanceof ApiError && err.data.code === "PRICE_CHANGED")) {
        setError("Prices changed.");
      } else {
        setError((err as Error).message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="terminal-bg flex min-h-screen flex-col lg:h-screen">
      <MarketHeader title="Counter" settings={market.settings} connection={market.connection} now={now} preview={market.preview}>
        {!market.preview && <LogoutButton returnTo="/counter" role="staff" />}
      </MarketHeader>

      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-4 p-3 sm:p-4 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section className="flex flex-col lg:min-h-0">
          <nav className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto pb-3">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`h-11 shrink-0 rounded-full px-5 text-sm font-semibold transition ${
                  c === category ? "bg-text text-ink" : "border border-line bg-panel text-muted hover:text-text"
                }`}
              >
                {c}
              </button>
            ))}
          </nav>
          <div className="no-scrollbar flex-1 lg:min-h-0 lg:overflow-y-auto">
            {!market.loaded ? (
              <p className="p-8 text-center text-muted">Loading menu…</p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-3 pb-4">
                {shown.map((item) => (
                  <ItemTile
                    key={item.id}
                    item={item}
                    quantity={cart.find((l) => l.id === item.id)?.qty ?? 0}
                    onAdd={() => setQty(item.id, (cart.find((l) => l.id === item.id)?.qty ?? 0) + 1)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        <CartPanel
          lines={cart}
          items={byId}
          gstPercent={gstPercent}
          onQty={setQty}
          onClear={() => setCart([])}
          onReview={lockPrices}
        />
      </div>

      <ConfirmDialog
        open={locked !== null}
        lines={locked ?? []}
        items={byId}
        gstPercent={gstPercent}
        busy={busy}
        error={error}
        onBack={() => setLocked(null)}
        onRefresh={lockPrices}
        onConfirm={placeOrder}
      />
      <OrderDone order={placed} onNewOrder={() => setPlaced(null)} />

      {/* Only visible when printing */}
      {placed && (
        <div className="print-only receipt-print">
          <Receipt order={placed} />
        </div>
      )}
    </div>
  );
}
