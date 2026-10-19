"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { api } from "@/lib/client-api";

export function LoginForm() {
  const params = useSearchParams();
  const role = params.get("role") === "admin" ? "admin" : "staff";
  const requested = params.get("next") ?? "";
  // Only allow returning to a page on this site.
  const next = requested.startsWith("/") && !requested.startsWith("//") ? requested : role === "admin" ? "/admin" : "/counter";

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/login", { body: { role, password } });
      window.location.assign(next);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="terminal-bg flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-3xl border border-line bg-panel/90 p-8 shadow-[0_2rem_5rem_rgb(0_0_0/0.5)]"
      >
        <Logo className="text-3xl" />
        <h1 className="mt-8 font-display text-2xl font-bold">{role === "admin" ? "Admin login" : "Staff login"}</h1>
        <p className="mt-1 text-sm text-muted">
          {role === "admin" ? "Menu, prices, TV screens and sales." : "Counter and kitchen screens."}
        </p>

        <label className="mt-6 block text-xs font-semibold uppercase tracking-wider text-muted" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 h-14 w-full rounded-xl border border-line-strong bg-ink px-4 text-lg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/30"
        />
        {error && <p className="mt-3 rounded-lg bg-up/10 px-3 py-2 text-sm font-medium text-up">{error}</p>}

        <button
          disabled={busy || !password}
          className="mt-6 h-14 w-full rounded-xl bg-gold font-display text-lg font-bold text-ink transition hover:brightness-110 disabled:opacity-50"
        >
          {busy ? "Checking…" : "Log in"}
        </button>
        <Link href="/" className="mt-5 block text-center text-sm text-muted hover:text-text">
          ← All screens
        </Link>
      </form>
    </main>
  );
}
