import { dropStatus, formatCountdown, formatPrice } from "@/lib/market";
import type { MarketSettings, MenuItem } from "@/lib/types";

/** "Drops ₹5 in 3:42" with a progress bar, or the reason there is no countdown. */
export function DropCountdown({
  item,
  settings,
  now,
  className = "",
}: {
  item: MenuItem;
  settings: MarketSettings | null;
  now: number;
  className?: string;
}) {
  const status = dropStatus(item, settings, now || Date.parse(item.timer_started_at));
  const step = formatPrice(settings?.price_step ?? 5);

  if (status.kind !== "timer") {
    const [text, color] =
      status.kind === "floor"
        ? ["At lowest price", "text-down"]
        : status.kind === "crash"
          ? ["Crash price!", "text-up"]
          : status.kind === "paused"
            ? ["Price on hold", "text-gold"]
            : ["", "text-muted"];
    return (
      <div className={`flex items-center gap-[0.6em] whitespace-nowrap font-semibold uppercase tracking-[0.06em] ${color} ${className}`}>
        <span className="h-[0.55em] w-[0.55em] rounded-full bg-current" />
        {text}
      </div>
    );
  }

  const soon = status.seconds <= 30;
  return (
    <div className={`flex items-center gap-[0.8em] ${className}`}>
      <div className="relative h-[0.42em] flex-1 overflow-hidden rounded-full bg-line">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-linear ${soon ? "bg-down" : "bg-down/55"}`}
          style={{ width: `${status.fraction * 100}%` }}
        />
      </div>
      <span className={`tabular shrink-0 font-semibold ${soon ? "text-down" : "text-muted"}`}>
        ▼ {step} in <span className="text-text">{formatCountdown(status.seconds)}</span>
      </span>
    </div>
  );
}
