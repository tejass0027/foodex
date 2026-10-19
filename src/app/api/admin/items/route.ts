import { requireApiRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";
import { validateItem } from "@/lib/menu-validation";
import { getServerSupabase } from "@/lib/supabase/server";

/** Add a dish. It starts at its base price. */
export async function POST(request: Request) {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const checked = validateItem(await readJson(request));
  if (checked.error !== undefined) return jsonError(checked.error);
  const value = checked.value;

  const supabase = getServerSupabase();
  const { data: last } = await supabase
    .from("menu_items")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error: dbError } = await supabase
    .from("menu_items")
    .insert({ ...value, current_price: value.base_price, sort_order: (last?.sort_order ?? 0) + 1 })
    .select()
    .single();
  if (dbError) return jsonError("Could not save the dish.", 500);
  return Response.json({ item: data });
}
