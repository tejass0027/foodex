export type TvScreen = 1 | 2;

export type MenuItem = {
  id: string;
  name: string;
  category: string;
  image_url: string | null;
  base_price: number;
  current_price: number;
  min_price: number;
  max_price: number;
  last_sold_at: string | null;
  timer_started_at: string;
  pre_crash_price: number | null;
  tv_screen: TvScreen;
  sort_order: number;
  is_active: boolean;
};

export type MarketSettings = {
  pricing_paused: boolean;
  demo_mode: boolean;
  /** Market Crash on: prices were dropped to their minimum; no time limit. */
  crash_active: boolean;
  price_step: number;
  decay_seconds: number;
  demo_decay_seconds: number;
  gst_percent: number;
  tv_rotate_seconds: number;
  /** Dishes on one page of TV 1 / TV 2: 4, 6, 9, 12 or 16. */
  tv_page_size: number;
  timezone: string;
};

export type OrderStatus = "new" | "preparing" | "ready" | "completed";

export type OrderLine = {
  item_id: string | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

export type Order = {
  id: string;
  token: number | null;
  status: OrderStatus;
  subtotal: number;
  gst_percent: number;
  gst: number;
  total: number;
  is_demo: boolean;
  created_at: string;
  items: OrderLine[];
};

export type PricePoint = { price: number; at: number };

/** Postgres numeric values can arrive as strings; normalise them. */
export function toMenuItem(row: Record<string, unknown>): MenuItem {
  return {
    ...(row as unknown as MenuItem),
    base_price: Number(row.base_price),
    current_price: Number(row.current_price),
    min_price: Number(row.min_price),
    max_price: Number(row.max_price),
    pre_crash_price: row.pre_crash_price == null ? null : Number(row.pre_crash_price),
    tv_screen: Number(row.tv_screen) === 2 ? 2 : 1,
  };
}

export function toSettings(row: Record<string, unknown>): MarketSettings {
  return {
    ...(row as unknown as MarketSettings),
    price_step: Number(row.price_step),
    gst_percent: Number(row.gst_percent),
  };
}

export function toOrder(row: Record<string, unknown>): Order {
  const items = (row.items as Record<string, unknown>[] | undefined) ?? [];
  return {
    ...(row as unknown as Order),
    subtotal: Number(row.subtotal),
    gst_percent: Number(row.gst_percent),
    gst: Number(row.gst),
    total: Number(row.total),
    items: items.map((l) => ({
      item_id: (l.item_id as string) ?? null,
      item_name: String(l.item_name),
      quantity: Number(l.quantity),
      unit_price: Number(l.unit_price),
      line_total: Number(l.line_total),
    })),
  };
}
