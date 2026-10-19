import { formatCountdown } from "@/lib/market";

/** Big "Market Crash" banner with a countdown to the end of the crash. */
export function CrashBanner({ crashUntil, now, className = "" }: { crashUntil: string; now: number; className?: string }) {
  const left = Math.max(0, Math.ceil((Date.parse(crashUntil) - now) / 1000));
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
      <span className="relative flex items-center gap-[1.4rem] font-display text-[3.2rem] font-bold uppercase tracking-[0.04em]">
        <span className="animate-live">⚡</span>
        Market Crash: everything at rock-bottom prices
      </span>
      <span className="tabular relative rounded-[1rem] bg-ink/85 px-[1.6rem] py-[0.5rem] font-display text-[2.6rem] font-bold text-gold">
        Ends in {now ? formatCountdown(left) : "--:--"}
      </span>
    </div>
  );
}
