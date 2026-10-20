"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MarketHeader } from "@/components/MarketHeader";
import { LogoutButton } from "@/components/LogoutButton";
import { MarketTab } from "./MarketTab";
import { MenuTab } from "./MenuTab";
import { OverviewTab } from "./OverviewTab";
import { ScreensTab } from "./ScreensTab";
import { api } from "@/lib/client-api";
import { getPreviewMarket } from "@/lib/preview";
import { runPreviewAdmin } from "@/lib/preview-admin";
import { useMarket, useServerNow } from "@/lib/use-market";

const TABS = [
  { id: "overview", label: "Sales" },
  { id: "menu", label: "Menu" },
  { id: "screens", label: "TV screens" },
  { id: "market", label: "Market controls" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export type Notify = (message: string, tone?: "ok" | "error") => void;
/** Sends a request to an admin API route and reports the result as a toast. */
export type Run = (path: string, options: { method?: string; body?: unknown; form?: FormData }, success?: string) => Promise<boolean>;

export function AdminApp() {
  const market = useMarket({ historyPoints: 120 });
  const now = useServerNow(market.serverOffset);
  const [tab, setTab] = useState<TabId>("overview");
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error"; n: number } | null>(null);

  // Remember the open tab in the address (#menu) so a refresh keeps it.
  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (TABS.some((t) => t.id === id)) setTab(id as TabId);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const notify: Notify = useCallback((message, tone = "ok") => setToast((t) => ({ message, tone, n: (t?.n ?? 0) + 1 })), []);

  const run: Run = useCallback(
    async (path, options, success) => {
      if (market.preview) {
        try {
          const error = runPreviewAdmin(path, options);
          if (error) {
            notify(error, "error");
            return false;
          }
          if (success) notify(success);
          return true;
        } catch (e) {
          notify((e as Error).message, "error");
          return false;
        }
      }
      try {
        await api(path, options);
        if (success) notify(success);
        return true;
      } catch (e) {
        notify((e as Error).message, "error");
        return false;
      }
    },
    [market.preview, notify],
  );

  return (
    <div className="terminal-bg min-h-screen">
      <MarketHeader title="Admin" settings={market.settings} connection={market.connection} now={now} preview={market.preview}>
        {!market.preview && <LogoutButton role="admin" returnTo="/admin" />}
      </MarketHeader>

      <nav className="no-scrollbar sticky top-0 z-30 flex gap-1 overflow-x-auto border-b border-line bg-ink/85 px-3 backdrop-blur sm:px-6">
        {TABS.map((t) => (
          <a
            key={t.id}
            href={`#${t.id}`}
            onClick={() => setTab(t.id)}
            className={`relative shrink-0 px-4 py-3.5 text-sm font-semibold transition ${tab === t.id ? "text-text" : "text-muted hover:text-text"}`}
          >
            {t.label}
            {tab === t.id && <motion.span layoutId="admin-tab" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gold" />}
          </a>
        ))}
      </nav>

      {market.preview && (
        <div className="mx-auto mt-4 max-w-7xl px-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-info/30 bg-info/10 px-4 py-3 text-sm text-info">
            <p>
              <b>Preview mode.</b> Menu, photo and TV changes are saved in this browser only and show on its TV tabs. Connect
              Supabase (see README) to save them for every device and to see real sales.
            </p>
            <button
              onClick={() => {
                getPreviewMarket().resetSample();
                notify("Sample menu restored");
              }}
              className="shrink-0 rounded-lg border border-info/40 px-3 py-1.5 font-semibold hover:bg-info/10"
            >
              Restore sample menu
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
        {tab === "overview" && <OverviewTab market={market} preview={market.preview} now={now} />}
        {tab === "menu" && <MenuTab items={market.items} run={run} />}
        {tab === "screens" && <ScreensTab items={market.items} settings={market.settings} run={run} />}
        {tab === "market" && <MarketTab settings={market.settings} items={market.items} run={run} />}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.n}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className={`rounded-2xl px-5 py-3 text-sm font-semibold shadow-2xl ${
                toast.tone === "ok" ? "bg-down text-ink" : "bg-up text-white"
              }`}
            >
              {toast.message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
