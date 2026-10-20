import type { MarketSettings, MenuItem } from "./types";

export function formatPrice(value: number): string {
  const hasPaise = Math.round(value * 100) % 100 !== 0;
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatMoney(value: number): string {
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Change of the current price against the base price. */
export function priceChange(item: MenuItem) {
  const amount = item.current_price - item.base_price;
  const percent = item.base_price > 0 ? (amount / item.base_price) * 100 : 0;
  const direction: "up" | "down" | "flat" = amount > 0 ? "up" : amount < 0 ? "down" : "flat";
  return { amount, percent, direction };
}

export function formatPercent(percent: number): string {
  return `${Math.abs(percent).toFixed(1)}%`;
}

export function isCrashActive(settings: MarketSettings | null): boolean {
  return Boolean(settings?.crash_active);
}

export function decaySeconds(settings: MarketSettings): number {
  return settings.demo_mode ? settings.demo_decay_seconds : settings.decay_seconds;
}

export type DropStatus =
  | { kind: "timer"; seconds: number; fraction: number }
  | { kind: "floor" }
  | { kind: "paused" }
  | { kind: "crash" }
  | { kind: "unknown" };

/** How long until this item's next ₹ drop, as shown on the boards. */
export function dropStatus(item: MenuItem, settings: MarketSettings | null, now: number): DropStatus {
  if (!settings) return { kind: "unknown" };
  if (settings.pricing_paused) return { kind: "paused" };
  // During a crash, dishes still at their lowest show "Crash price!"; ones customers have
  // already bought back up count down to their next drop as usual.
  if (isCrashActive(settings) && item.current_price <= item.min_price) return { kind: "crash" };
  if (item.current_price <= item.min_price) return { kind: "floor" };
  const period = decaySeconds(settings);
  const elapsed = (now - Date.parse(item.timer_started_at)) / 1000;
  const seconds = Math.max(0, Math.ceil(period - elapsed));
  return { kind: "timer", seconds, fraction: Math.min(1, Math.max(0, elapsed / period)) };
}

export function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Choices for "dishes per TV page" in admin; 9 is the default. */
export const PAGE_SIZES = [4, 6, 9, 12, 16] as const;
export const DEFAULT_PAGE_SIZE = 9;

export function isPageSize(value: unknown): value is number {
  return (PAGE_SIZES as readonly unknown[]).includes(value);
}

export function pageSize(settings: MarketSettings | null): number {
  return isPageSize(settings?.tv_page_size) ? settings.tv_page_size : DEFAULT_PAGE_SIZE;
}

/**
 * Menu order used on every screen: dishes grouped by category (categories in the order
 * their first dish was added), then by their own order inside the category.
 */
export function sortForMenu(items: MenuItem[]): MenuItem[] {
  const categoryRank = new Map<string, number>();
  for (const item of items) {
    categoryRank.set(item.category, Math.min(categoryRank.get(item.category) ?? Infinity, item.sort_order));
  }
  return [...items].sort(
    (a, b) =>
      categoryRank.get(a.category)! - categoryRank.get(b.category)! ||
      a.category.localeCompare(b.category) ||
      a.sort_order - b.sort_order ||
      a.name.localeCompare(b.name),
  );
}

/** Grid shape of one TV page for each "dishes per page" choice. */
export const PAGE_GRID: Record<number, { cols: number; rows: number }> = {
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
  9: { cols: 3, rows: 3 },
  12: { cols: 4, rows: 3 },
  16: { cols: 4, rows: 4 },
};

export type BoardGroup = { category: string; rows: MenuItem[][] };

/**
 * Splits a sorted menu into TV pages. Every category starts on a new row, and a
 * category is kept on one page whenever it fits, so dishes always appear grouped.
 */
export function boardPages(sorted: MenuItem[], cols: number, rowsPerPage: number): BoardGroup[][] {
  const groups: BoardGroup[] = [];
  for (const item of sorted) {
    let group = groups[groups.length - 1];
    if (!group || group.category !== item.category) {
      group = { category: item.category, rows: [] };
      groups.push(group);
    }
    const lastRow = group.rows[group.rows.length - 1];
    if (!lastRow || lastRow.length >= cols) group.rows.push([item]);
    else lastRow.push(item);
  }

  const pages: BoardGroup[][] = [];
  let page: BoardGroup[] = [];
  let used = 0;
  const finishPage = () => {
    if (page.length) pages.push(page);
    page = [];
    used = 0;
  };
  for (const group of groups) {
    if (used > 0 && used + group.rows.length > rowsPerPage && group.rows.length <= rowsPerPage) finishPage();
    let rows = group.rows;
    while (rows.length) {
      const take = rows.slice(0, rowsPerPage - used);
      page.push({ category: group.category, rows: take });
      used += take.length;
      rows = rows.slice(take.length);
      if (used >= rowsPerPage) finishPage();
    }
  }
  finishPage();
  return pages;
}

/**
 * TV 3 rankings. Both lists rank by % change against base price:
 * "lowest" = biggest discount first, "highest" = biggest rise first.
 * An item never appears in both lists.
 */
export function rankings(items: MenuItem[], size = 5) {
  const active = items.filter((i) => i.is_active);
  const pct = (i: MenuItem) => priceChange(i).percent;
  const lowest = [...active]
    .sort((a, b) => pct(a) - pct(b) || a.current_price - b.current_price)
    .slice(0, size);
  const taken = new Set(lowest.map((i) => i.id));
  const highest = [...active]
    .filter((i) => !taken.has(i.id))
    .sort((a, b) => pct(b) - pct(a) || b.current_price - a.current_price)
    .slice(0, size);
  return { lowest, highest };
}

/** Default TV split: whole categories, balanced so both TVs get a similar number of items. */
export function splitEvenly(items: MenuItem[]): Map<string, 1 | 2> {
  const byCategory = new Map<string, MenuItem[]>();
  for (const item of sortForMenu(items)) {
    byCategory.set(item.category, [...(byCategory.get(item.category) ?? []), item]);
  }
  const total = items.length;
  const result = new Map<string, 1 | 2>();
  let onFirst = 0;
  for (const group of byCategory.values()) {
    // Keep a category together unless that would overshoot half by a lot.
    const screen: 1 | 2 = onFirst + group.length / 2 <= total / 2 ? 1 : 2;
    if (screen === 1) onFirst += group.length;
    for (const item of group) result.set(item.id, screen);
  }
  return result;
}
