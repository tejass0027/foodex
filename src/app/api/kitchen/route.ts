import { requireApiRole } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";
import { toOrder } from "@/lib/types";

/** Open orders for the kitchen screen (last 18 hours, demo orders excluded). */
export async function GET() {
  const denied = await requireApiRole("staff");
  if (denied) return denied;
  const since = new Date(Date.now() - 18 * 3600_000).toISOString();
  const { data, error } = await getServerSupabase()
    .from("orders")
    .select("*, items:order_items(item_id, item_name, quantity, unit_price, line_total)")
    .eq("is_demo", false)
    .in("status", ["new", "preparing", "ready"])
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) return jsonError("Could not load orders.", 500);
  return Response.json({ orders: data.map(toOrder) });
}
