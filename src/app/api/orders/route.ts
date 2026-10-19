import { requireApiRole } from "@/lib/auth";
import { jsonError, readJson } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";
import { toOrder } from "@/lib/types";

type Line = { item_id: string; quantity: number; expected_price: number };

/** Counter places an order. Prices are locked inside the database (see place_order in setup.sql). */
export async function POST(request: Request) {
  const denied = await requireApiRole("staff");
  if (denied) return denied;

  const { lines } = await readJson<{ lines: Line[] }>(request);
  const valid =
    Array.isArray(lines) &&
    lines.length > 0 &&
    lines.length <= 50 &&
    lines.every(
      (l) =>
        typeof l?.item_id === "string" &&
        Number.isInteger(l.quantity) &&
        l.quantity >= 1 &&
        l.quantity <= 99 &&
        typeof l.expected_price === "number",
    );
  if (!valid) return jsonError("The order is empty or has a wrong quantity.");

  const { data, error } = await getServerSupabase().rpc("place_order", {
    p_lines: lines.map(({ item_id, quantity, expected_price }) => ({ item_id, quantity, expected_price })),
  });

  if (error) {
    if (error.message.includes("PRICE_CHANGED")) {
      let changes: unknown = [];
      try {
        changes = JSON.parse(error.details ?? "[]");
      } catch {}
      return jsonError("Prices changed. Please confirm the new prices with the customer.", 409, { code: "PRICE_CHANGED", changes });
    }
    if (error.message.includes("ITEM_UNAVAILABLE")) return jsonError("One of the dishes is no longer available.", 409);
    if (error.message.includes("INVALID_QUANTITY")) return jsonError("Quantities must be between 1 and 99.");
    console.error("place_order failed", error);
    return jsonError("Could not place the order. Please try again.", 500);
  }
  return Response.json({ order: toOrder(data) });
}
