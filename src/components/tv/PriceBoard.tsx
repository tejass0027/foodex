"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MarketHeader } from "@/components/MarketHeader";
import { BoardCard } from "./BoardCard";
import { CrashBanner } from "./CrashBanner";
import { TvLoading, TvShell } from "./TvShell";
import { BOARD_PAGE_SIZE, decaySeconds, formatPrice, isCrashActive, sortForMenu } from "@/lib/market";
import { useMarket, useServerNow } from "@/lib/use-market";

/** Grid shape for n cards, chosen so cards stay as large as possible. */
function gridFor(n: number) {
  if (n <= 2) return { cols: 2, rows: 1 };
  if (n === 3) return { cols: 3, rows: 1 };
  if (n === 4) return { cols: 2, rows: 2 };
  if (n <= 6) return { cols: 3, rows: 2 };
  return { cols: 3, rows: 3 };
}

/** TV 1 and TV 2: the live menu, split between the two screens in admin. */
export function PriceBoard({ screen }: { screen: 1 | 2 }) {
  const market = useMarket({ historyPoints: 30 });
  const now = useServerNow(market.serverOffset);
  const { settings } = market;

  const items = sortForMenu(market.items.filter((i) => i.is_active && i.tv_screen === screen));
  const pageCount = Math.max(1, Math.ceil(items.length / BOARD_PAGE_SIZE));
  const [page, setPage] = useState(0);
  const current = page % pageCount;
  const pageItems = items.slice(current * BOARD_PAGE_SIZE, (current + 1) * BOARD_PAGE_SIZE);
  const { cols, rows } = gridFor(Math.min(items.length, BOARD_PAGE_SIZE));

  const rotateMs = (settings?.tv_rotate_seconds ?? 15) * 1000;
  useEffect(() => {
    if (pageCount < 2) return;
    const id = setInterval(() => setPage((p) => p + 1), rotateMs);
    return () => clearInterval(id);
  }, [pageCount, rotateMs]);

  const crash = isCrashActive(settings, now);

  return (
    <TvShell>
      <MarketHeader
        size="tv"
        title={`Live Prices · Screen ${screen}`}
        settings={settings}
        connection={market.connection}
        now={now}
        preview={market.preview}
      />

      {!market.loaded ? (
        <TvLoading />
      ) : items.length === 0 ? (
        <TvLoading label={`No dishes on screen ${screen} yet. Add them in admin.`} />
      ) : (
        <main className="relative min-h-0 flex-1 px-[3rem] py-[1.8rem]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current}
              className="grid h-full gap-[1.6rem]"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
              }}
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            >
              {pageItems.map((item) => (
                <BoardCard
                  key={item.id}
                  item={item}
                  settings={settings}
                  now={now}
                  history={market.history.get(item.id) ?? []}
                  compact={rows >= 3}
                />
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
