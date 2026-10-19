"use client";

import { FoodImage } from "@/components/FoodImage";
import { Button, Card } from "./ui";
import { BOARD_PAGE_SIZE, formatPrice, sortForMenu, splitEvenly } from "@/lib/market";
import type { MarketSettings, MenuItem } from "@/lib/types";
import type { Run } from "./AdminApp";

/** Choose which dishes appear on TV 1 and TV 2. */
export function ScreensTab({ items, settings, run }: { items: MenuItem[]; settings: MarketSettings | null; run: Run }) {
  const menu = sortForMenu(items);
  const active = menu.filter((i) => i.is_active);

  const move = (list: MenuItem[], to: 1 | 2, message: string) =>
    run("/api/admin/screens", { body: { assignments: list.map((i) => ({ id: i.id, tv_screen: to })) } }, message);

  function autoSplit() {
    const plan = splitEvenly(active);
    const changes = active.filter((i) => plan.get(i.id) !== i.tv_screen).map((i) => ({ id: i.id, tv_screen: plan.get(i.id)! }));
    if (changes.length === 0) return;
    run("/api/admin/screens", { body: { assignments: changes } }, "Menu split evenly over TV 1 and TV 2");
  }

  return (
    <div className="space-y-5">
      <Card
        title="TV screens"
        subtitle="Open each link on its own TV and press F (or click) for full screen. All three update live."
        action={
          <Button variant="primary" onClick={autoSplit}>
            Split evenly by category
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { href: "/tv/1", name: "TV 1", note: "Price board, part 1" },
            { href: "/tv/2", name: "TV 2", note: "Price board, part 2" },
            { href: "/tv/3", name: "TV 3", note: "Lowest & highest prices" },
          ].map((tv) => (
            <a
              key={tv.href}
              href={tv.href}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center justify-between rounded-2xl border border-line bg-ink/60 px-4 py-3 transition hover:border-gold/60"
            >
              <span>
                <span className="block font-display text-lg font-bold">{tv.name}</span>
                <span className="text-sm text-muted">{tv.note}</span>
              </span>
              <span className="text-sm font-semibold text-gold group-hover:underline">Open ↗</span>
            </a>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {([1, 2] as const).map((screen) => {
          const onScreen = active.filter((i) => i.tv_screen === screen);
          const other: 1 | 2 = screen === 1 ? 2 : 1;
          const pages = Math.ceil(onScreen.length / BOARD_PAGE_SIZE);
          const byCategory = groupBy(onScreen);
          return (
            <Card
              key={screen}
              title={`TV ${screen}`}
              subtitle={
                pages > 1
                  ? `${onScreen.length} dishes · ${pages} pages, switching every ${settings?.tv_rotate_seconds ?? 15} s`
                  : `${onScreen.length} dishes · all on one page`
              }
            >
              {onScreen.length === 0 && <p className="py-8 text-center text-sm text-muted">No dishes on this TV.</p>}
              <div className="space-y-4">
                {[...byCategory].map(([category, list]) => (
                  <div key={category}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted">{category}</span>
                      <button
                        onClick={() => move(list, other, `${category} moved to TV ${other}`)}
                        className="text-xs font-semibold text-gold hover:underline"
                      >
                        {screen === 1 ? `Move all to TV 2 →` : `← Move all to TV 1`}
                      </button>
                    </div>
                    <ul className="divide-y divide-line rounded-2xl border border-line">
                      {list.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 px-3 py-2">
                          <FoodImage src={item.image_url} name={item.name} className="h-9 w-9 shrink-0 rounded-lg text-[0.5rem]" />
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.name}</span>
                          <span className="tabular text-sm text-muted">{formatPrice(item.current_price)}</span>
                          <Button variant="ghost" className="h-9 px-3" onClick={() => move([item], other, `${item.name} moved to TV ${other}`)}>
                            {screen === 1 ? "TV 2 →" : "← TV 1"}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function groupBy(items: MenuItem[]) {
  const map = new Map<string, MenuItem[]>();
  for (const item of items) map.set(item.category, [...(map.get(item.category) ?? []), item]);
  return map;
}
