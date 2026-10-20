"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, ConfirmModal, Field, Toggle, inputClass } from "./ui";
import { PAGE_SIZES, isCrashActive, pageSize } from "@/lib/market";
import type { MarketSettings, MenuItem } from "@/lib/types";
import type { Run } from "./AdminApp";

/** Pause / crash / demo / reset, and the market's numbers. */
export function MarketTab({ settings, items, run }: { settings: MarketSettings | null; items: MenuItem[]; run: Run }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmCrash, setConfirmCrash] = useState(false);
  const crash = isCrashActive(settings);
  const onSale = items.filter((i) => i.is_active);
  const stillLow = onSale.filter((i) => i.current_price < i.base_price).length;
  const market = (action: string, message: string, extra: Record<string, unknown> = {}) =>
    run("/api/admin/market", { body: { action, ...extra } }, message);

  if (!settings) return <p className="text-muted">Loading…</p>;

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card
        title="Live pricing"
        subtitle={
          settings.pricing_paused
            ? "Paused: prices are frozen. Orders still work, at the frozen prices."
            : "Running: prices rise with orders and drop when a dish isn't ordered."
        }
      >
        <div className="flex items-center justify-between rounded-2xl border border-line bg-ink/60 px-4 py-3">
          <span className={`font-display text-lg font-bold ${settings.pricing_paused ? "text-gold" : "text-down"}`}>
            {settings.pricing_paused ? "⏸ Paused" : "● Live"}
          </span>
          {settings.pricing_paused ? (
            <Button variant="primary" onClick={() => market("resume", "Live pricing resumed")}>
              Resume live pricing
            </Button>
          ) : (
            <Button onClick={() => market("pause", "Live pricing paused")}>Pause live pricing</Button>
          )}
        </div>
      </Card>

      <Card
        title="Market Crash ⚡"
        subtitle="Every dish drops to its lowest price at once. No time limit: each order pushes prices back up as usual, and the crash ends by itself when every dish is back to its usual price."
      >
        {crash ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-up/40 bg-up/10 px-4 py-3">
            <span className="font-display text-lg font-bold text-up">
              Crash on · <span className="tabular">{stillLow}</span> of {onSale.length} dishes still below usual
            </span>
            <Button variant="danger" onClick={() => market("end-crash", "Crash ended. Prices stay where they are.")}>
              End crash
            </Button>
          </div>
        ) : (
          <Button variant="danger" onClick={() => setConfirmCrash(true)}>
            Start Market Crash
          </Button>
        )}
      </Card>

      <Card
        title="Demo mode"
        subtitle="For showing FoodEx to restaurant owners: simulated customers order every few seconds and prices drop every minute. Demo orders are not counted in sales and never reach the kitchen."
      >
        <div className="flex items-center justify-between rounded-2xl border border-line bg-ink/60 px-4 py-3">
          <span className="font-semibold">{settings.demo_mode ? "Demo is running" : "Demo is off"}</span>
          <Toggle on={settings.demo_mode} onChange={(on) => market(on ? "demo-on" : "demo-off", on ? "Demo mode on" : "Demo mode off")} />
        </div>
        <p className="mt-3 text-xs text-faint">Keep at least one TV screen open while the demo runs; it also nudges the market along.</p>
      </Card>

      <Card title="Reset prices" subtitle="Sets every dish back to its usual price and restarts all timers. Also ends a crash.">
        <Button onClick={() => setConfirmReset(true)}>Reset all prices to usual</Button>
      </Card>

      <RulesCard settings={settings} run={run} />

      <ConfirmModal
        open={confirmCrash}
        title="Start a Market Crash?"
        message="Every price drops to its minimum right now and the TVs turn red. Customers' orders then push prices back up, ₹5 at a time. The crash ends by itself once every dish is back to its usual price, or when you press End crash."
        confirmLabel="Start crash"
        danger
        onCancel={() => setConfirmCrash(false)}
        onConfirm={() => {
          setConfirmCrash(false);
          market("crash", "Market Crash started!");
        }}
      />
      <ConfirmModal
        open={confirmReset}
        title="Reset all prices?"
        message="Every dish goes back to its usual price right now."
        confirmLabel="Reset prices"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          market("reset", "All prices reset");
        }}
      />
    </div>
  );
}

// How far away customers can read prices on a 45" TV with each choice.
const PAGE_HINTS: Record<number, string> = {
  4: "Biggest text: prices readable ~6 m on a 45\" TV",
  6: "Large text: prices readable ~4 m on a 45\" TV",
  9: "Prices readable ~3.4 m on a 45\" TV",
  12: "Prices readable ~3 m on a 45\" TV",
  16: "Smallest: prices readable ~2.5 m on a 45\" TV",
};

function RulesCard({ settings, run }: { settings: MarketSettings; run: Run }) {
  const [step, setStep] = useState(String(settings.price_step));
  const [decay, setDecay] = useState(String(settings.decay_seconds / 60));
  const [gst, setGst] = useState(String(settings.gst_percent));
  const [rotate, setRotate] = useState(String(settings.tv_rotate_seconds));
  const [perPage, setPerPage] = useState(String(pageSize(settings)));

  function save(e: FormEvent) {
    e.preventDefault();
    run(
      "/api/admin/market",
      {
        body: {
          action: "settings",
          settings: {
            price_step: Number(step),
            decay_minutes: Number(decay),
            gst_percent: Number(gst),
            tv_rotate_seconds: Number(rotate),
            tv_page_size: Number(perPage),
          },
        },
      },
      "Market rules saved",
    );
  }

  return (
    <Card title="Market rules" subtitle="Changes apply straight away on every screen." className="lg:col-span-2">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:items-end">
        <Field label="Price step (₹)" hint="Up per dish sold, down per drop">
          <input className={inputClass} type="number" min={1} step={1} value={step} onChange={(e) => setStep(e.target.value)} />
        </Field>
        <Field label="Drop after (minutes)" hint={settings.demo_mode ? "Without an order (1 min in demo)" : "Without an order"}>
          <input className={inputClass} type="number" min={1} step={1} value={decay} onChange={(e) => setDecay(e.target.value)} />
        </Field>
        <Field label="GST (%)" hint="Added to every bill">
          <input className={inputClass} type="number" min={0} step={0.5} value={gst} onChange={(e) => setGst(e.target.value)} />
        </Field>
        <Field label="Dishes per TV page" hint={PAGE_HINTS[Number(perPage)]}>
          <select className={inputClass} value={perPage} onChange={(e) => setPerPage(e.target.value)}>
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n} dishes
              </option>
            ))}
          </select>
        </Field>
        <Field label="TV page time (s)" hint="When a TV has more dishes">
          <input className={inputClass} type="number" min={5} step={1} value={rotate} onChange={(e) => setRotate(e.target.value)} />
        </Field>
        <div className="pb-5">
          <Button type="submit" variant="primary" className="w-full">
            Save rules
          </Button>
        </div>
      </form>
    </Card>
  );
}
