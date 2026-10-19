"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getBrowserSupabase } from "./supabase/browser";
import { isSupabaseConfigured } from "./supabase/config";
import { getPreviewMarket, type PreviewSnapshot } from "./preview";
import { toMenuItem, toSettings, type MarketSettings, type MenuItem, type PricePoint } from "./types";

export type Connection = "connecting" | "live" | "offline";

export type MarketData = {
  items: MenuItem[];
  settings: MarketSettings | null;
  history: Map<string, PricePoint[]>;
  connection: Connection;
  /** Milliseconds to add to Date.now() to get the database clock. */
  serverOffset: number;
  preview: boolean;
  loaded: boolean;
};

const HEARTBEAT_MS = 15_000;
const FULL_RELOAD_MS = 60_000;
const RESUBSCRIBE_AFTER_MS = 20_000;

/**
 * Live menu + market settings for any screen.
 * Loads everything once, then listens for changes over Supabase Realtime.
 * Reconnects by itself after network drops and reloads to catch up.
 */
export function useMarket(options: { historyPoints?: number } = {}): MarketData {
  const live = useLiveMarket(isSupabaseConfigured, options.historyPoints ?? 0);
  const preview = usePreviewMarket(!isSupabaseConfigured);
  return isSupabaseConfigured ? live : preview!;
}

const emptySubscribe = () => () => {};

function usePreviewMarket(enabled: boolean): MarketData | null {
  const market = enabled ? getPreviewMarket() : null;
  const snapshot = useSyncExternalStore<PreviewSnapshot | null>(
    market ? market.subscribe : emptySubscribe,
    market ? market.getSnapshot : () => null,
    () => null,
  );
  if (!enabled) return null;
  return {
    items: snapshot?.items ?? [],
    settings: snapshot?.settings ?? null,
    history: snapshot?.history ?? new Map(),
    connection: snapshot ? "live" : "connecting",
    serverOffset: 0,
    preview: true,
    loaded: Boolean(snapshot),
  };
}

function useLiveMarket(enabled: boolean, historyPoints: number): MarketData {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [settings, setSettings] = useState<MarketSettings | null>(null);
  const [history, setHistory] = useState<Map<string, PricePoint[]>>(() => new Map());
  const [subscribed, setSubscribed] = useState(false);
  const [reachable, setReachable] = useState(true);
  const [serverOffset, setServerOffset] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const offsetRef = useRef(0);
  const itemsRef = useRef<MenuItem[]>([]);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!enabled || !supabase) return;
    let stopped = false;
    let channel: RealtimeChannel | null = null;
    let lostSince: number | null = Date.now();

    async function load() {
      const [itemsRes, settingsRes] = await Promise.all([
        supabase!.from("menu_items").select("*"),
        supabase!.from("settings").select("*").eq("id", 1).single(),
      ]);
      if (stopped) return;
      if (itemsRes.error || settingsRes.error) {
        setReachable(false);
        return;
      }
      itemsRef.current = itemsRes.data.map(toMenuItem);
      setItems(itemsRef.current);
      setSettings(toSettings(settingsRes.data));
      setLoaded(true);
      if (historyPoints > 0) {
        const { data } = await supabase!.rpc("recent_history", { p_points: historyPoints });
        if (stopped || !data) return;
        const map = new Map<string, PricePoint[]>();
        for (const row of data as { item_id: string; price: number; recorded_at: string }[]) {
          const list = map.get(row.item_id) ?? [];
          list.push({ price: Number(row.price), at: Date.parse(row.recorded_at) });
          map.set(row.item_id, list);
        }
        setHistory(map);
      }
    }

    // Keeps the market moving even if the database scheduler is slow,
    // checks the connection, and syncs our clock with the database.
    async function heartbeat() {
      const sentAt = Date.now();
      const { data, error } = await supabase!.rpc("tick");
      if (stopped) return;
      if (error || !data) {
        setReachable(false);
        return;
      }
      const offset = Date.parse((data as { server_time: string }).server_time) - (sentAt + Date.now()) / 2;
      // Ignore tiny jitter so countdowns don't wobble.
      if (Math.abs(offset - offsetRef.current) > 500) {
        offsetRef.current = offset;
        setServerOffset(offset);
      }
      setReachable(true);
    }

    function onItemChange(payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) {
      const prev = itemsRef.current;
      if (payload.eventType === "DELETE") {
        itemsRef.current = prev.filter((i) => i.id !== payload.old.id);
        setItems(itemsRef.current);
        return;
      }
      const next = toMenuItem(payload.new);
      const old = prev.find((i) => i.id === next.id);
      itemsRef.current = old ? prev.map((i) => (i.id === next.id ? next : i)) : [...prev, next];
      setItems(itemsRef.current);
      if (historyPoints > 0 && (!old || old.current_price !== next.current_price)) {
        const point = { price: next.current_price, at: Date.now() };
        setHistory((h) => new Map(h).set(next.id, [...(h.get(next.id) ?? []), point].slice(-historyPoints)));
      }
    }

    function subscribe() {
      const mine = supabase!
        .channel(`market-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, onItemChange)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "settings" }, (payload) =>
          setSettings(toSettings(payload.new)),
        )
        .subscribe((status) => {
          if (stopped || channel !== mine) return;
          if (status === "SUBSCRIBED") {
            lostSince = null;
            setSubscribed(true);
            load(); // catch up on anything missed while disconnected
          } else {
            lostSince ??= Date.now();
            setSubscribed(false);
          }
        });
      channel = mine;
    }

    // If the live channel stays down, rebuild it from scratch.
    function watchdog() {
      if (lostSince !== null && Date.now() - lostSince > RESUBSCRIBE_AFTER_MS) {
        const old = channel;
        lostSince = Date.now();
        subscribe();
        if (old) supabase!.removeChannel(old);
      }
    }

    function catchUp() {
      if (document.visibilityState === "visible") {
        load();
        heartbeat();
      }
    }

    load();
    heartbeat();
    subscribe();
    const timers = [
      setInterval(heartbeat, HEARTBEAT_MS),
      setInterval(load, FULL_RELOAD_MS),
      setInterval(watchdog, 5_000),
    ];
    const goneOffline = () => setReachable(false);
    window.addEventListener("online", catchUp);
    window.addEventListener("offline", goneOffline);
    document.addEventListener("visibilitychange", catchUp);

    return () => {
      stopped = true;
      timers.forEach(clearInterval);
      window.removeEventListener("online", catchUp);
      window.removeEventListener("offline", goneOffline);
      document.removeEventListener("visibilitychange", catchUp);
      if (channel) supabase.removeChannel(channel);
    };
  }, [enabled, historyPoints]);

  return {
    items,
    settings,
    history,
    connection: subscribed && reachable ? "live" : loaded ? "offline" : "connecting",
    serverOffset,
    preview: false,
    loaded,
  };
}

/** Current time on the database clock, refreshed every `intervalMs`. 0 until mounted. */
export function useServerNow(serverOffset: number, intervalMs = 1000): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => setNow(Date.now() + serverOffset);
    const first = setTimeout(update, 0);
    const id = setInterval(update, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [serverOffset, intervalMs]);
  return now;
}

/** Returns "up" / "down" for a moment after a price changes, for flash effects. */
export function usePriceFlash(price: number, durationMs = 1200): "up" | "down" | null {
  const [previous, setPrevious] = useState(price);
  const [flash, setFlash] = useState<{ dir: "up" | "down"; n: number } | null>(null);
  if (price !== previous) {
    setPrevious(price);
    setFlash({ dir: price > previous ? "up" : "down", n: (flash?.n ?? 0) + 1 });
  }
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), durationMs);
    return () => clearTimeout(id);
  }, [flash, durationMs]);
  return flash?.dir ?? null;
}
