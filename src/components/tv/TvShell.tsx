"use client";

import { useEffect, useState, type ReactNode } from "react";

const RELOAD_AFTER_MS = 12 * 3600_000; // fresh start twice a day keeps TV browsers healthy

/**
 * Wrapper for the TV screens: scales everything to the screen size,
 * hides the cursor, keeps the screen awake and goes full screen on click / F key.
 */
export function TvShell({ children }: { children: ReactNode }) {
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("tv-mode");

    let lock: WakeLockSentinel | null = null;
    const keepAwake = async () => {
      try {
        if (document.visibilityState === "visible") lock = await navigator.wakeLock?.request("screen");
      } catch {
        // Not supported or not allowed; the TV's own settings will apply.
      }
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "f" || e.key === "F") toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);

    const hideHint = setTimeout(() => setHint(false), 10_000);
    const reload = setTimeout(() => {
      if (navigator.onLine) window.location.reload();
    }, RELOAD_AFTER_MS);

    return () => {
      root.classList.remove("tv-mode");
      document.removeEventListener("visibilitychange", keepAwake);
      window.removeEventListener("keydown", onKey);
      clearTimeout(hideHint);
      clearTimeout(reload);
      lock?.release().catch(() => {});
    };
  }, []);

  return (
    <div
      className="terminal-bg fixed inset-0 flex select-none flex-col overflow-hidden"
      onClick={() => {
        toggleFullscreen();
        setHint(false);
      }}
    >
      {children}
      {hint && (
        <div className="pointer-events-none absolute bottom-[8rem] left-1/2 -translate-x-1/2 rounded-full border border-line-strong bg-panel/90 px-[2rem] py-[0.9rem] text-[1.4rem] font-medium text-muted shadow-2xl">
          Click anywhere or press <b className="text-text">F</b> for full screen
        </div>
      )}
    </div>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

/** Shown while the first prices load. */
export function TvLoading({ label = "Opening the market…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <span className="animate-live font-display text-[2.4rem] font-semibold uppercase tracking-[0.2em] text-muted">
        {label}
      </span>
    </div>
  );
}
