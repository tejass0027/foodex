import { requireApiRole } from "@/lib/auth";
import { businessDate, jsonError } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";
import { toOrder } from "@/lib/types";

/** Today's sales for the admin dashboard (demo orders are counted separately). */
export async function GET() {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const supabase = getServerSupabase();

  const { data: settings } = await supabase.from("settings").select("timezone").eq("id", 1).single();
  const timezone = settings?.timezone ?? "Asia/Kolkata";
  const today = businessDate(timezone);

  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(item_id, item_name, quantity, unit_price, line_total)")
    .eq("business_date", today)
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) return jsonError("Could not load sales.", 500);

  const all = data.map(toOrder);
  const orders = all.filter((o) => !o.is_demo);
  const hourOf = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: timezone });

  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, revenue: 0, orders: 0 }));
  const byItem = new Map<string, { name: string; quantity: number; revenue: number }>();
  let revenue = 0;
  let gst = 0;
  let itemsSold = 0;

  for (const order of orders) {
    revenue += order.total;
    gst += order.gst;
    const slot = byHour[Number(hourOf.format(new Date(order.created_at)))];
    slot.revenue += order.total;
    slot.orders += 1;
    for (const line of order.items) {
      itemsSold += line.quantity;
      const entry = byItem.get(line.item_name) ?? { name: line.item_name, quantity: 0, revenue: 0 };
      entry.quantity += line.quantity;
      entry.revenue += line.line_total;
      byItem.set(line.item_name, entry);
    }
  }

  return Response.json({
    date: today,
    timezone,
    orderCount: orders.length,
    revenue: Math.round(revenue * 100) / 100,
    gst: Math.round(gst * 100) / 100,
    itemsSold,
    averageOrder: orders.length ? Math.round((revenue / orders.length) * 100) / 100 : 0,
    demoOrderCount: all.length - orders.length,
    byHour: byHour.map((h) => ({ ...h, revenue: Math.round(h.revenue * 100) / 100 })),
    topItems: [...byItem.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 8),
    recentOrders: orders.slice(0, 40),
  });
}
