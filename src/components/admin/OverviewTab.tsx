"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, StatTile, inputBase } from "./ui";
import { formatMoney, formatPrice, sortForMenu } from "@/lib/market";
import { api } from "@/lib/client-api";
import type { MarketData } from "@/lib/use-market";
import type { Order } from "@/lib/types";

type Stats = {
  date: string;
  orderCount: number;
  revenue: number;
  gst: number;
  itemsSold: number;
  averageOrder: number;
  demoOrderCount: number;
  byHour: { hour: number; revenue: number; orders: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
  recentOrders: Order[];
};

const AXIS_TICK = { fill: "var(--color-muted)", fontSize: 12 };
const STATS_REFRESH_MS = 20_000;

export function OverviewTab({ market, preview, now }: { market: MarketData; preview: boolean; now: number }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;
    const load = () =>
      api<Stats>("/api/admin/stats")
        .then((s) => {
          setStats(s);
          setError(null);
        })
        .catch((e: Error) => setError(e.message));
    load();
    const id = setInterval(load, STATS_REFRESH_MS);
    return () => clearInterval(id);
  }, [preview]);

  return (
    <div className="space-y-5">
      {error && <p className="rounded-2xl bg-up/10 px-4 py-3 text-sm text-up">{error}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Revenue today" value={formatMoney(stats?.revenue ?? 0)} note={`incl. ${formatMoney(stats?.gst ?? 0)} GST`} />
        <StatTile label="Orders today" value={stats?.orderCount ?? 0} note={stats?.demoOrderCount ? `+ ${stats.demoOrderCount} demo orders (not counted)` : "Real orders only"} />
        <StatTile label="Average order" value={formatMoney(stats?.averageOrder ?? 0)} />
        <StatTile label="Dishes sold" value={stats?.itemsSold ?? 0} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card title="Revenue by hour" subtitle={stats ? `Today, ${stats.date}` : "Today"}>
          <RevenueChart byHour={stats?.byHour ?? []} />
        </Card>
        <Card title="Best sellers today" subtitle="By number sold">
          <TopItems items={stats?.topItems ?? []} />
        </Card>
      </div>

      <PriceHistoryCard market={market} now={now} />

      <Card title="Today's orders" subtitle="Newest first. Open a bill to reprint it.">
        <RecentOrders orders={stats?.recentOrders ?? []} />
      </Card>
    </div>
  );
}

function RevenueChart({ byHour }: { byHour: Stats["byHour"] }) {
  const currentHour = new Date().getHours();
  const withSales = byHour.filter((h) => h.orders > 0).map((h) => h.hour);
  const from = Math.min(8, ...withSales);
  const to = Math.max(currentHour, 20, ...withSales);
  const data = byHour.filter((h) => h.hour >= from && h.hour <= to).map((h) => ({ ...h, label: hourLabel(h.hour) }));

  if (byHour.length === 0) return <Empty text="Sales will appear here as orders come in." />;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={56} tickFormatter={(v: number) => shortRupees(v)} />
          <Tooltip
            cursor={{ fill: "rgb(255 255 255 / 0.05)" }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
              if (!active || !p) return null;
              return (
                <ChartTip title={p.label}>
                  {formatMoney(p.revenue)} · {p.orders} order{p.orders === 1 ? "" : "s"}
                </ChartTip>
              );
            }}
          />
          <Bar dataKey="revenue" fill="var(--color-gold)" radius={[4, 4, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function TopItems({ items }: { items: Stats["topItems"] }) {
  if (items.length === 0) return <Empty text="No sales yet today." />;
  const max = Math.max(...items.map((i) => i.quantity));
  return (
    <ol className="space-y-3">
      {items.map((item, i) => (
        <li key={item.name} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-3">
          <span className="tabular text-sm font-bold text-muted">{i + 1}</span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{item.name}</div>
            <div className="mt-1 h-1.5 rounded-full bg-line">
              <div className="h-full rounded-full bg-gold/80" style={{ width: `${(item.quantity / max) * 100}%` }} />
            </div>
          </div>
          <div className="tabular text-right text-sm">
            <div className="font-bold">{item.quantity} sold</div>
            <div className="text-muted">{formatMoney(item.revenue)}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function PriceHistoryCard({ market, now }: { market: MarketData; now: number }) {
  const items = useMemo(() => sortForMenu(market.items), [market.items]);
  const [chosen, setChosen] = useState<string | null>(null);
  const item = items.find((i) => i.id === chosen) ?? items[0];
  const points = (item && market.history.get(item.id)) ?? [];
  // Extend the line to "now" so the latest price is drawn as a flat step.
  const data = item && points.length ? [...points, { price: item.current_price, at: Math.max(now, points[points.length - 1].at) }] : [];

  return (
    <Card
      title="Price history"
      subtitle="Every price change, live. Dashed lines: usual, lowest and highest allowed price."
      action={
        <select className={`${inputBase} w-full sm:w-60`} value={item?.id ?? ""} onChange={(e) => setChosen(e.target.value)}>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      }
    >
      {!item || data.length < 2 ? (
        <Empty text="Not enough price changes yet." />
      ) : (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 12, right: 64, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis
                dataKey="at"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tick={AXIS_TICK}
                axisLine={false}
                tickLine={false}
                minTickGap={40}
                tickFormatter={(t: number) => new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              />
              <YAxis
                domain={[item.min_price - 5, item.max_price + 5]}
                tick={AXIS_TICK}
                axisLine={false}
                tickLine={false}
                width={56}
                tickFormatter={(v: number) => formatPrice(v)}
              />
              <ReferenceLine y={item.base_price} stroke="var(--color-muted)" strokeDasharray="5 5" label={refLabel("Usual")} />
              <ReferenceLine y={item.max_price} stroke="var(--color-faint)" strokeDasharray="2 6" label={refLabel("Max")} />
              <ReferenceLine y={item.min_price} stroke="var(--color-faint)" strokeDasharray="2 6" label={refLabel("Min")} />
              <Tooltip
                cursor={{ stroke: "var(--color-line-strong)" }}
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as { price: number; at: number } | undefined;
                  if (!active || !p) return null;
                  return (
                    <ChartTip title={new Date(p.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" })}>
                      {formatPrice(p.price)}
                    </ChartTip>
                  );
                }}
              />
              <Line type="stepAfter" dataKey="price" stroke="var(--color-gold)" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

function RecentOrders({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return <Empty text="No orders yet today." />;
  return (
    <div className="no-scrollbar -mx-2 overflow-x-auto">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-muted">
            <th className="px-2 py-2 font-semibold">Token</th>
            <th className="px-2 py-2 font-semibold">Time</th>
            <th className="px-2 py-2 font-semibold">Items</th>
            <th className="px-2 py-2 text-right font-semibold">Total</th>
            <th className="px-2 py-2 font-semibold">Status</th>
            <th className="px-2 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="tabular px-2 py-2.5 font-display text-base font-bold text-gold">#{o.token}</td>
              <td className="tabular px-2 py-2.5 text-muted">
                {new Date(o.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </td>
              <td className="max-w-[22rem] truncate px-2 py-2.5">{o.items.map((l) => `${l.quantity}× ${l.item_name}`).join(", ")}</td>
              <td className="tabular px-2 py-2.5 text-right font-semibold">{formatMoney(o.total)}</td>
              <td className="px-2 py-2.5 capitalize text-muted">{o.status}</td>
              <td className="px-2 py-2.5 text-right">
                <Link href={`/bill/${o.id}`} className="font-semibold text-gold hover:underline">
                  Bill
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartTip({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line-strong bg-panel-2 px-3 py-2 text-sm shadow-xl">
      <div className="text-xs text-muted">{title}</div>
      <div className="tabular font-semibold text-text">{children}</div>
    </div>
  );
}

function refLabel(text: string) {
  return { value: text, position: "right" as const, fill: "var(--color-muted)", fontSize: 12 };
}

function Empty({ text }: { text: string }) {
  return <p className="flex h-40 items-center justify-center text-sm text-muted">{text}</p>;
}

function hourLabel(hour: number) {
  const suffix = hour < 12 ? "am" : "pm";
  return `${hour % 12 === 0 ? 12 : hour % 12}${suffix}`;
}

function shortRupees(v: number) {
  return v >= 1000 ? `₹${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `₹${v}`;
}
