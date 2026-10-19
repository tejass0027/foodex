"use client";

import { useRouter } from "next/navigation";
import { api } from "@/lib/client-api";

export function LogoutButton({ role, returnTo }: { role: "staff" | "admin"; returnTo: string }) {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        router.replace(`/login?role=${role}&next=${encodeURIComponent(returnTo)}`);
      }}
      className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-muted transition hover:border-line-strong hover:text-text"
    >
      Log out
    </button>
  );
}
