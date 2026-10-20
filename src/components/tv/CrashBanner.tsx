import type { MenuItem } from "@/lib/types";

/** Big "Market Crash" banner. No time limit: it shows how many dishes are still at their lowest. */
export function CrashBanner({ items, className = "" }: { items: MenuItem[]; className?: string }) {
  const onSale = items.filter((i) => i.is_active);
  const atLowest = onSale.filter((i) => i.current_price <= i.min_price).length;
  return (
    <div
      className={`relative flex items-center justify-between overflow-hidden bg-gradient-to-r from-up via-[#d61f3c] to-up px-[3rem] text-white ${className}`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: "repeating-linear-gradient(-45deg, #000 0 1.2rem, transparent 1.2rem 2.4rem)",
        }}
      />
      <span className="relative flex min-w-0 items-center gap-[1.4rem] truncate whitespace-nowrap font-display text-[3rem] font-bold uppercase tracking-[0.04em]">
        <span className="animate-live">⚡</span>
        Market Crash: buy before prices climb back!
      </span>
      <span className="tabular relative whitespace-nowrap rounded-[1rem] bg-ink/85 px-[1.6rem] py-[0.5rem] font-display text-[2.4rem] font-bold text-gold">
        {atLowest} of {onSale.length} still at lowest
      </span>
    </div>
  );
}
