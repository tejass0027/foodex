"use client";

import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { isCrashActive } from "@/lib/market";
import type { Connection } from "@/lib/use-market";
import type { MarketSettings } from "@/lib/types";

type Props = {
  title: string;
  settings: MarketSettings | null;
  connection: Connection;
  now: number;
  preview?: boolean;
  size?: "tv" | "app";
  children?: ReactNode;
};

/** Brand bar shared by every screen: logo, screen name, market status, LIVE dot, clock. */
export function MarketHeader({ title, settings, connection, now, preview, size = "app", children }: Props) {
  const tv = size === "tv";
  return (
    <header
      className={`flex shrink-0 items-center justify-between border-b border-line bg-panel/70 backdrop-blur ${
        tv ? "h-[7rem] px-[3rem]" : "h-16 px-4 sm:px-6"
      }`}
    >
      <div className={`flex min-w-0 items-center ${tv ? "gap-[2rem]" : "gap-3 sm:gap-4"}`}>
        <Logo className={tv ? "text-[3.2rem]" : "text-2xl"} />
        <span className={`bg-line-strong ${tv ? "h-[3rem] w-[0.15rem]" : "hidden h-6 w-px sm:block"}`} />
        <span
          className={`truncate font-display font-semibold uppercase text-muted ${
            tv ? "text-[1.9rem] tracking-[0.12em]" : "hidden text-sm tracking-[0.14em] sm:block"
          }`}
        >
          {title}
        </span>
      </div>

      <div className={`flex items-center ${tv ? "gap-[2.5rem]" : "gap-3 sm:gap-5"}`}>
        {children}
        {preview && (
          <span
            className={`rounded-full border border-info/40 font-semibold uppercase text-info ${
              tv ? "px-[1.2rem] py-[0.4rem] text-[1.3rem] tracking-[0.1em]" : "px-2.5 py-1 text-[11px] tracking-wider"
            }`}
            title="Supabase is not connected yet, showing sample data"
          >
            Preview
          </span>
        )}
        <MarketStatus settings={settings} now={now} tv={tv} />
        <LiveDot connection={connection} tv={tv} />
        <Clock now={now} tv={tv} />
      </div>
    </header>
  );
}

function MarketStatus({ settings, now, tv }: { settings: MarketSettings | null; now: number; tv: boolean }) {
  const crash = isCrashActive(settings, now);
  const [label, color] = crash
    ? ["Market Crash", "text-up border-up/50 bg-up/10"]
    : settings?.pricing_paused
      ? ["Prices Paused", "text-gold border-gold/50 bg-gold/10"]
      : ["Market Open", "text-down border-down/40 bg-down/10"];
  return (
    <span
      className={`items-center rounded-full border font-display font-bold uppercase ${color} ${
        tv
          ? "inline-flex gap-[0.8rem] px-[1.4rem] py-[0.5rem] text-[1.5rem] tracking-[0.1em]"
          : "hidden gap-2 px-3 py-1 text-xs tracking-wider md:inline-flex"
      }`}
    >
      <span className={`rounded-full bg-current ${crash ? "animate-live" : ""} ${tv ? "h-[0.8rem] w-[0.8rem]" : "h-2 w-2"}`} />
      {label}
    </span>
  );
}

function LiveDot({ connection, tv }: { connection: Connection; tv: boolean }) {
  const live = connection === "live";
  return (
    <span
      className={`inline-flex items-center font-display font-bold uppercase ${live ? "text-up" : "text-faint"} ${
        tv ? "gap-[0.6rem] text-[1.5rem] tracking-[0.12em]" : "gap-1.5 text-xs tracking-wider"
      }`}
      title={live ? "Live prices" : connection === "connecting" ? "Connecting…" : "Connection lost, reconnecting…"}
    >
      <span className={`relative inline-flex ${tv ? "h-[1rem] w-[1rem]" : "h-2.5 w-2.5"}`}>
        {live && <span className="absolute inset-0 animate-ping rounded-full bg-up/70" />}
        <span className={`relative inline-flex h-full w-full rounded-full ${live ? "bg-up" : "bg-faint"}`} />
      </span>
      {live ? "Live" : connection === "connecting" ? "Connecting" : "Offline"}
    </span>
  );
}

function Clock({ now, tv }: { now: number; tv: boolean }) {
  const text = now
    ? new Date(now).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true })
    : "";
  return (
    <span
      className={`tabular text-right font-display font-semibold uppercase text-text ${
        tv ? "min-w-[15rem] text-[2.6rem]" : "hidden min-w-[7.5rem] text-lg sm:inline"
      }`}
    >
      {text}
    </span>
  );
}
