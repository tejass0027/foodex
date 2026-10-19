import { requireApiRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";
import { toOrder, type OrderStatus } from "@/lib/types";

const STATUSES: OrderStatus[] = ["new", "preparing", "ready", "completed"];

/** One order with its lines, for the bill. */
export async function GET(_request: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const denied = await requireApiRole("staff");
  if (denied) return denied;
  const { id } = await ctx.params;
  const { data, error } = await getServerSupabase().rpc("order_json", { p_order_id: id });
  if (error || !data) return jsonError("Order not found.", 404);
  return Response.json({ order: toOrder(data) });
}

/** Kitchen moves an order along: new → preparing → ready → completed. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const denied = await requireApiRole("staff");
  if (denied) return denied;
  const { id } = await ctx.params;
  const { status } = await readJson<{ status: OrderStatus }>(request);
  if (!status || !STATUSES.includes(status)) return jsonError("Unknown status.");
  const { error } = await getServerSupabase()
    .from("orders")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return jsonError("Could not update the order.", 500);
  return Response.json({ ok: true });
}
