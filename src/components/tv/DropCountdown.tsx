import { dropStatus, formatCountdown, formatPrice } from "@/lib/market";
import type { MarketSettings, MenuItem } from "@/lib/types";

/** "Drops ₹5 in 3:42" with a progress bar, or the reason there is no countdown. */
export function DropCountdown({
  item,
  settings,
  now,
  className = "",
  short = false,
  red = false,
}: {
  item: MenuItem;
  settings: MarketSettings | null;
  now: number;
  className?: string;
  /** Text only ("▼ 0:52" / "Lowest"), for the smallest cards. */
  short?: boolean;
  /** Market Crash: countdown in red like the rest of the screen. */
  red?: boolean;
}) {
  const status = dropStatus(item, settings, now || Date.parse(item.timer_started_at));
  const step = formatPrice(settings?.price_step ?? 5);

  if (status.kind !== "timer") {
    const [text, shortText, color] =
      status.kind === "floor"
        ? ["At lowest price", "Lowest", "text-down"]
        : status.kind === "crash"
          ? ["Crash price!", "Crash!", "text-up"]
          : status.kind === "paused"
            ? ["Price on hold", "On hold", "text-gold"]
            : ["", "", "text-muted"];
    if (short) {
      return <span className={`whitespace-nowrap font-semibold uppercase tracking-[0.04em] ${color} ${className}`}>{shortText}</span>;
    }
    return (
      <div className={`flex items-center gap-[0.6em] whitespace-nowrap font-semibold uppercase tracking-[0.06em] ${color} ${className}`}>
        <span className="h-[0.55em] w-[0.55em] rounded-full bg-current" />
        {text}
      </div>
    );
  }

  const soon = status.seconds <= 30;
  const accent = red ? "text-up" : "text-down";
  if (short) {
    return (
      <span className={`tabular whitespace-nowrap font-semibold ${soon ? accent : "text-muted"} ${className}`}>
        ▼ in <span className="text-text">{formatCountdown(status.seconds)}</span>
      </span>
    );
  }
  return (
    <div className={`flex items-center gap-[0.8em] ${className}`}>
      <div className="relative h-[0.42em] flex-1 overflow-hidden rounded-full bg-line">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-linear ${
            red ? (soon ? "bg-up" : "bg-up/55") : soon ? "bg-down" : "bg-down/55"
          }`}
          style={{ width: `${status.fraction * 100}%` }}
        />
      </div>
      <span className={`tabular shrink-0 font-semibold ${soon ? accent : "text-muted"}`}>
        ▼ {step} in <span className="text-text">{formatCountdown(status.seconds)}</span>
      </span>
    </div>
  );
}
