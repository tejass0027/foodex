import { requireApiRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";
import { validateItem, type ItemInput } from "@/lib/menu-validation";
import { getServerSupabase } from "@/lib/supabase/server";

/** Edit a dish. If new min/max no longer fit the live price, the database moves it inside the range. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/items/[id]">) {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const { id } = await ctx.params;
  const supabase = getServerSupabase();

  const { data: existing } = await supabase.from("menu_items").select("*").eq("id", id).maybeSingle();
  if (!existing) return jsonError("Dish not found.", 404);
  const current: ItemInput = {
    ...existing,
    base_price: Number(existing.base_price),
    min_price: Number(existing.min_price),
    max_price: Number(existing.max_price),
  };

  const checked = validateItem(await readJson(request), current);
  if (checked.error !== undefined) return jsonError(checked.error);
  const value = checked.value;

  const update: Record<string, unknown> = { ...value };
  // A dish coming back on the menu gets a fresh price-drop timer.
  if (value.is_active && !existing.is_active) update.timer_started_at = new Date().toISOString();

  const { data, error: dbError } = await supabase.from("menu_items").update(update).eq("id", id).select().single();
  if (dbError) return jsonError("Could not save the dish.", 500);
  return Response.json({ item: data });
}

/** Delete a dish. Past bills keep the dish name and the price paid. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/admin/items/[id]">) {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const { id } = await ctx.params;
  const { error } = await getServerSupabase().from("menu_items").delete().eq("id", id);
  if (error) return jsonError("Could not delete the dish.", 500);
  return Response.json({ ok: true });
}
