"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MarketHeader } from "@/components/MarketHeader";
import { LogoutButton } from "@/components/LogoutButton";
import { api } from "@/lib/client-api";
import { useMarket, useServerNow } from "@/lib/use-market";
import type { Order, OrderStatus } from "@/lib/types";

const POLL_MS = 3000;

const COLUMNS: { status: OrderStatus; title: string; accent: string; action: string; next: OrderStatus }[] = [
  { status: "new", title: "New", accent: "text-gold border-gold/50", action: "Start preparing", next: "preparing" },
  { status: "preparing", title: "Preparing", accent: "text-info border-info/50", action: "Mark ready", next: "ready" },
  { status: "ready", title: "Ready for pickup", accent: "text-down border-down/50", action: "Collected ✓", next: "completed" },
];

/** Kitchen screen: incoming orders by token, moved along with one tap. */
export function KitchenApp() {
  const market = useMarket();
  const now = useServerNow(market.serverOffset);
  const [orders, setOrders] = useState<Order[]>(() => (market.preview ? previewOrders() : []));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    if (market.preview) return;
    try {
      const { orders: fresh } = await api<{ orders: Order[] }>("/api/kitchen");
      setLoadError(null);
      setOrders(fresh);
      const ids = new Set(fresh.map((o) => o.id));
      if (seen.current && fresh.some((o) => !seen.current!.has(o.id))) ding(sound);
      seen.current = ids;
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, [market.preview, sound]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  async function move(order: Order, next: OrderStatus) {
    setOrders((list) => (next === "completed" ? list.filter((o) => o.id !== order.id) : list.map((o) => (o.id === order.id ? { ...o, status: next } : o))));
    if (market.preview) return;
    try {
      await api(`/api/orders/${order.id}`, { method: "PATCH", body: { status: next } });
    } catch (e) {
      setLoadError((e as Error).message);
      load();
    }
  }

  return (
    <div className="terminal-bg flex min-h-screen flex-col lg:h-screen">
      <MarketHeader title="Kitchen" settings={market.settings} connection={market.connection} now={now} preview={market.preview}>
        <button
          onClick={() => {
            setSound((s) => !s);
            if (!sound) ding(true);
          }}
          className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
            sound ? "border-gold/50 text-gold" : "border-line text-muted hover:text-text"
          }`}
        >
          {sound ? "🔔 Sound on" : "🔕 Sound off"}
        </button>
        {!market.preview && <LogoutButton role="staff" returnTo="/kitchen" />}
      </MarketHeader>

      {loadError && <div className="bg-up/15 px-6 py-2 text-center text-sm font-semibold text-up">{loadError} Retrying…</div>}

      <main className="grid flex-1 gap-4 p-4 md:grid-cols-3 lg:min-h-0">
        {COLUMNS.map((col) => {
          const list = orders.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="flex flex-col rounded-3xl border border-line bg-panel/80 lg:min-h-0">
              <header className={`flex items-center justify-between border-b px-5 py-4 ${col.accent}`}>
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide">{col.title}</h2>
                <span className="tabular rounded-full bg-current/10 px-3 py-0.5 font-display text-xl font-bold">{list.length}</span>
              </header>
              <div className="no-scrollbar flex-1 space-y-3 p-3 lg:min-h-0 lg:overflow-y-auto">
                <AnimatePresence initial={false}>
                  {list.map((order) => (
                    <OrderCard key={order.id} order={order} now={now} action={col.action} onAction={() => move(order, col.next)} />
                  ))}
                </AnimatePresence>
                {list.length === 0 && <p className="py-10 text-center text-muted">Nothing here</p>}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

function OrderCard({ order, now, action, onAction }: { order: Order; now: number; action: string; onAction: () => void }) {
  const minutes = now ? Math.max(0, Math.floor((now - Date.parse(order.created_at)) / 60000)) : 0;
  const late = minutes >= 10 && order.status !== "ready";
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: -16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60 }}
      className="rounded-2xl border border-line-strong bg-panel-2 p-4"
    >
      <div className="flex items-baseline justify-between">
        <span className="tabular font-display text-5xl font-bold text-gold">#{order.token}</span>
        <span className={`tabular text-sm font-semibold ${late ? "text-up" : "text-muted"}`}>
          {minutes === 0 ? "just now" : `${minutes} min ago`}
        </span>
      </div>
      <ul className="mt-3 space-y-1.5">
        {order.items.map((line, i) => (
          <li key={i} className="flex gap-3 text-lg">
            <span className="tabular w-9 shrink-0 font-display font-bold text-gold">{line.quantity}×</span>
            <span className="font-semibold">{line.item_name}</span>
          </li>
        ))}
      </ul>
      <button
        onClick={onAction}
        className="mt-4 h-14 w-full rounded-xl bg-text font-display text-lg font-bold text-ink transition hover:bg-white active:scale-[0.99]"
      >
        {action}
      </button>
    </motion.article>
  );
}

/** Short two-tone chime for new orders. */
function ding(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.4);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {
    // Audio not available on this device.
  }
}

/** Sample tickets so the kitchen layout can be tried before Supabase is connected. */
function previewOrders(): Order[] {
  const at = (minAgo: number) => new Date(Date.now() - minAgo * 60000).toISOString();
  const order = (token: number, status: OrderStatus, minAgo: number, items: [number, string][]): Order => ({
    id: `preview-k${token}`,
    token,
    status,
    subtotal: 0,
    gst_percent: 5,
    gst: 0,
    total: 0,
    is_demo: false,
    created_at: at(minAgo),
    items: items.map(([quantity, item_name]) => ({ item_id: null, item_name, quantity, unit_price: 0, line_total: 0 })),
  });
  return [
    order(41, "ready", 12, [[2, "Masala Dosa"], [1, "Mango Lassi"]]),
    order(42, "preparing", 7, [[1, "Hyderabadi Biryani"], [2, "Watermelon Juice"]]),
    order(43, "preparing", 4, [[3, "Chicken Kathi Roll"]]),
    order(44, "new", 1, [[1, "Crispy Chicken Burger"], [1, "Classic Veg Burger"], [2, "Pav Bhaji"]]),
    order(45, "new", 0, [[2, "Chole Bhature"]]),
  ];
}
