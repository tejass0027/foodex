"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Receipt } from "./Receipt";
import { api } from "@/lib/client-api";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Order } from "@/lib/types";

/** Reprint page for a past bill: /bill/<order id> */
export function BillView({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(
    isSupabaseConfigured ? null : "Bills are saved once Supabase is connected (see README).",
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    api<{ order: Order }>(`/api/orders/${id}`)
      .then((r) => setOrder(r.order))
      .catch((e: Error) => setError(e.message));
  }, [id]);

  return (
    <main className="terminal-bg flex min-h-screen flex-col items-center gap-6 px-4 py-10">
      <div className="flex w-full max-w-[72mm] min-w-72 justify-between">
        <Link href="/admin" className="text-sm font-semibold text-muted hover:text-text">
          ← Back
        </Link>
        {order && (
          <button onClick={() => window.print()} className="rounded-lg bg-gold px-4 py-2 text-sm font-bold text-ink hover:brightness-110">
            🖨 Print
          </button>
        )}
      </div>
      {error && <p className="text-up">{error}</p>}
      {!order && !error && <p className="text-muted">Loading bill…</p>}
      {order && (
        <div className="receipt-print shadow-2xl">
          <Receipt order={order} />
        </div>
      )}
    </main>
  );
}
