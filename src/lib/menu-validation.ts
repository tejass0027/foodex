import "server-only";
import { isMoney } from "./api";

export type ItemInput = {
  name: string;
  category: string;
  image_url: string | null;
  base_price: number;
  min_price: number;
  max_price: number;
  tv_screen: 1 | 2;
  is_active: boolean;
  sort_order: number;
};

type Result = { value: Partial<ItemInput>; error?: undefined } | { error: string; value?: undefined };

/**
 * Checks the fields an admin sent for a menu item.
 * `existing` is the current item when editing, so partial updates are checked as a whole.
 */
export function validateItem(body: Record<string, unknown>, existing?: ItemInput): Result {
  const value: Partial<ItemInput> = {};

  if ("name" in body) {
    const name = String(body.name ?? "").trim();
    if (!name || name.length > 60) return { error: "Name must be 1–60 characters." };
    value.name = name;
  }
  if ("category" in body) {
    const category = String(body.category ?? "").trim();
    if (!category || category.length > 40) return { error: "Category must be 1–40 characters." };
    value.category = category;
  }
  if ("image_url" in body) {
    const url = body.image_url ? String(body.image_url).trim() : "";
    if (url && !/^https?:\/\/\S+$/i.test(url)) return { error: "Photo must be a web link starting with http(s)://" };
    value.image_url = url || null;
  }
  for (const key of ["base_price", "min_price", "max_price"] as const) {
    if (key in body) {
      if (!isMoney(body[key])) return { error: "Prices must be numbers between 0 and 1,00,000." };
      value[key] = Math.round((body[key] as number) * 100) / 100;
    }
  }
  if ("tv_screen" in body) {
    if (body.tv_screen !== 1 && body.tv_screen !== 2) return { error: "TV screen must be 1 or 2." };
    value.tv_screen = body.tv_screen;
  }
  if ("is_active" in body) value.is_active = Boolean(body.is_active);
  if ("sort_order" in body && Number.isInteger(body.sort_order)) value.sort_order = body.sort_order as number;

  const merged = { ...existing, ...value };
  if (!existing) {
    if (!merged.name || !merged.category) return { error: "Name and category are required." };
    if (merged.base_price === undefined || merged.min_price === undefined || merged.max_price === undefined) {
      return { error: "Base, minimum and maximum price are required." };
    }
  }
  if (
    merged.min_price !== undefined &&
    merged.base_price !== undefined &&
    merged.max_price !== undefined &&
    !(merged.min_price <= merged.base_price && merged.base_price <= merged.max_price)
  ) {
    return { error: "Prices must follow: minimum ≤ base ≤ maximum." };
  }
  return { value };
}
