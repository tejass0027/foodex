import { requireApiRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";

type Assignment = { id: string; tv_screen: 1 | 2 };

/** Choose which dishes show on TV 1 and which on TV 2. */
export async function POST(request: Request) {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const { assignments } = await readJson<{ assignments: Assignment[] }>(request);
  if (
    !Array.isArray(assignments) ||
    assignments.length > 500 ||
    !assignments.every((a) => typeof a?.id === "string" && (a.tv_screen === 1 || a.tv_screen === 2))
  ) {
    return jsonError("Invalid screen assignment.");
  }
  const supabase = getServerSupabase();
  const results = await Promise.all(
    assignments.map((a) => supabase.from("menu_items").update({ tv_screen: a.tv_screen }).eq("id", a.id)),
  );
  if (results.some((r) => r.error)) return jsonError("Some dishes could not be moved. Please try again.", 500);
  return Response.json({ ok: true });
}
