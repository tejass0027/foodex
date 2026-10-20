"use client";

import { Fragment, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { MarketHeader } from "@/components/MarketHeader";
import { BoardCard, type CardLayout } from "./BoardCard";
import { CrashAlert } from "./CrashAlert";
import { CrashBanner } from "./CrashBanner";
import { TvLoading, TvShell } from "./TvShell";
import { PAGE_GRID, boardPages, decaySeconds, formatPrice, isCrashActive, isPageSize, pageSize, sortForMenu, type BoardGroup } from "@/lib/market";
import { useMarket, useServerNow } from "@/lib/use-market";

/** Card style for a page with this many columns and rows. */
function layoutFor(cols: number, rows: number): CardLayout {
  if (rows <= 2) return "large";
  if (rows >= 4) return "dense";
  return cols <= 3 ? "compact" : "narrow";
}

const MAX_ROWS = 4; // more rows would make the text too small to read

/**
 * Columns and rows for a page. Each category gets its own row(s), so when categories are
 * small (e.g. 3 dishes) we use fewer columns and more rows instead of leaving gaps.
 */
function gridFor(perPage: number, categorySizes: number[]) {
  const shape = PAGE_GRID[perPage];
  const largest = Math.max(2, ...categorySizes);
  const cols = Math.min(shape.cols, largest);
  const rows = Math.min(MAX_ROWS, Math.max(shape.rows, Math.ceil(perPage / cols)));
  return { cols, rows };
}

function chunk<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

/**
 * TV 1 and TV 2: the live menu, split between the two screens in admin, one row per category.
 * screen "all" shows the whole menu on one display.
 * Add ?per=12 (4, 6, 9, 12 or 16) to the address to override dishes per page for this screen only.
 */
export function PriceBoard({ screen }: { screen: 1 | 2 | "all" }) {
  const perOverride = Number(useSearchParams().get("per"));
  const market = useMarket({ historyPoints: 30 });
  const now = useServerNow(market.serverOffset);
  const { settings } = market;

  const items = sortForMenu(market.items.filter((i) => i.is_active && (screen === "all" || i.tv_screen === screen)));
  const perPage = isPageSize(perOverride) ? perOverride : pageSize(settings);
  // 16 per page is a true 4 × 4 grid: dishes stay in category order and each card shows its
  // category. Other sizes give every category its own labelled row(s).
  const fourByFour = perPage === 16;
  let cols: number;
  let rowsPerPage: number;
  let pages: BoardGroup[][];
  if (fourByFour) {
    cols = 4;
    rowsPerPage = 4;
    pages = chunk(chunk(items, cols), rowsPerPage).map((rows) => [{ category: "", rows }]);
  } else {
    const perCategory = new Map<string, number>();
    for (const item of items) perCategory.set(item.category, (perCategory.get(item.category) ?? 0) + 1);
    ({ cols, rows: rowsPerPage } = gridFor(perPage, [...perCategory.values()]));
    pages = boardPages(items, cols, rowsPerPage);
  }
  const labelColumn = !fourByFour;
  const pageCount = Math.max(1, pages.length);
  const [page, setPage] = useState(0);
  const current = page % pageCount;
  const groups = pages[current] ?? [];
  const usedRows = groups.reduce((n, g) => n + g.rows.length, 0);
  // First grid row of each category on this page (row 1 is the top).
  const startRows = groups.map((_, i) => 1 + groups.slice(0, i).reduce((n, g) => n + g.rows.length, 0));
  // One page: rows grow to fill the screen. Several pages: every page keeps the same row height.
  const shownRows = pageCount === 1 ? usedRows : rowsPerPage;
  const layout = layoutFor(cols, shownRows);

  const rotateMs = (settings?.tv_rotate_seconds ?? 15) * 1000;
  useEffect(() => {
    if (pageCount < 2) return;
    const id = setInterval(() => setPage((p) => p + 1), rotateMs);
    return () => clearInterval(id);
  }, [pageCount, rotateMs]);

  const crash = isCrashActive(settings, now);
  const gap = shownRows >= 4 ? "gap-[1.1rem]" : "gap-[1.5rem]";

  return (
    <TvShell>
      <CrashAlert active={now ? crash : null} />
      <MarketHeader
        size="tv"
        title={screen === "all" ? "Live Prices · Full Menu" : `Live Prices · Screen ${screen}`}
        settings={settings}
        connection={market.connection}
        now={now}
        preview={market.preview}
      />

      {!market.loaded ? (
        <TvLoading />
      ) : items.length === 0 ? (
        <TvLoading label={screen === "all" ? "No dishes on sale yet. Add them in admin." : `No dishes on screen ${screen} yet. Add them in admin.`} />
      ) : (
        <main className="relative min-h-0 flex-1 px-[3rem] py-[1.8rem]">
          {crash && <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(255_77_94/0.12),transparent_70%)]" />}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current}
              className={`grid h-full ${gap}`}
              style={{
                gridTemplateColumns: `${labelColumn ? "9.5rem " : ""}repeat(${cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${shownRows}, minmax(0, 1fr))`,
              }}
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            >
              {groups.map((group, g) => (
                <Fragment key={group.category + group.rows[0][0].id}>
                  {labelColumn && <CategoryLabel name={group.category} row={startRows[g]} rows={group.rows.length} crash={crash} />}
                  {group.rows.map((row, r) => (
                    <Fragment key={row[0].id}>
                      {row.map((item, i) => (
                        <div key={item.id} className="grid min-h-0 min-w-0" style={{ gridColumn: i + (labelColumn ? 2 : 1), gridRow: startRows[g] + r }}>
                          <BoardCard
                            item={item}
                            settings={settings}
                            now={now}
                            history={market.history.get(item.id) ?? []}
                            layout={layout}
                            showCategory={fourByFour}
                            crash={crash}
                          />
                        </div>
                      ))}
                    </Fragment>
                  ))}
                </Fragment>
              ))}
            </motion.div>
          </AnimatePresence>
        </main>
      )}

      {crash && settings?.crash_until ? (
        <CrashBanner crashUntil={settings.crash_until} now={now} className="h-[6.5rem] shrink-0" />
      ) : (
        <footer className="flex h-[5rem] shrink-0 items-center justify-between border-t border-line bg-panel/70 px-[3rem] text-[1.6rem] text-muted">
          <span>
            <b className="font-semibold text-up">▲ {formatPrice(settings?.price_step ?? 5)}</b> with every order
            <span className="mx-[1.2rem] text-faint">·</span>
            <b className="font-semibold text-down">▼ {formatPrice(settings?.price_step ?? 5)}</b> every{" "}
            {settings ? Math.round(decaySeconds(settings) / 60) : 5} min without one
            <span className="mx-[1.2rem] text-faint">·</span>
            You pay the price on screen when you order
          </span>
          {pageCount > 1 && (
            <span className="flex items-center gap-[0.8rem]">
              {Array.from({ length: pageCount }, (_, i) => (
                <span
                  key={i}
                  className={`h-[0.9rem] rounded-full transition-all duration-500 ${
                    i === current ? "w-[2.8rem] bg-gold" : "w-[0.9rem] bg-line-strong"
                  }`}
                />
              ))}
            </span>
          )}
        </footer>
      )}
    </TvShell>
  );
}

/** Gold label at the start of each category's row(s). */
function CategoryLabel({ name, row, rows, crash }: { name: string; row: number; rows: number; crash: boolean }) {
  // Shrink long words (e.g. "DESSERTS") so they fit the 9.5rem label without breaking mid-word.
  const longestWord = Math.max(...name.split(" ").map((w) => w.length));
  const fontRem = Math.min(1.75, 11.4 / longestWord);
  return (
    <div
      className={`flex min-h-0 flex-col justify-center gap-[0.9rem] rounded-[1.4rem] border px-[0.8rem] transition-colors duration-700 ${
        crash ? "border-up/40 bg-gradient-to-b from-up/[0.2] to-up/[0.05]" : "border-gold/25 bg-gradient-to-b from-gold/[0.13] to-gold/[0.03]"
      }`}
      style={{ gridColumn: 1, gridRow: `${row} / span ${rows}` }}
    >
      <span className={`h-[0.35rem] w-[2.6rem] rounded-full ${crash ? "bg-up" : "bg-gold"}`} />
      <span
        className={`font-display font-bold uppercase leading-[1.1] tracking-[0.02em] [word-break:keep-all] ${crash ? "text-up" : "text-gold"}`}
        style={{ fontSize: `${fontRem}rem` }}
      >
        {name}
      </span>
    </div>
  );
}
