import type { ReactNode } from "react";
import { requirePageRole, type Role } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Shows its children only to logged-in staff/admins (otherwise redirects to /login).
 * Must sit inside <Suspense> because it reads the login cookie.
 * In preview mode (no Supabase yet) there is no real data, so no login is needed.
 */
export async function RequireRole({ role, returnTo, children }: { role: Role; returnTo: string; children: ReactNode }) {
  if (isSupabaseConfigured) await requirePageRole(role, returnTo);
  return <>{children}</>;
}

export function AppLoading() {
  return (
    <div className="terminal-bg flex min-h-screen items-center justify-center">
      <span className="animate-live font-display text-sm font-semibold uppercase tracking-[0.25em] text-muted">Loading…</span>
    </div>
  );
}
