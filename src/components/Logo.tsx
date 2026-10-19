/** FoodEx mark: a gold tile with rising candlesticks. Sized by font-size. */
export function Logo({ className = "", showName = true }: { className?: string; showName?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[0.35em] font-display font-bold leading-none ${className}`}>
      <svg viewBox="0 0 40 40" className="h-[1.15em] w-[1.15em] shrink-0" aria-hidden>
        <defs>
          <linearGradient id="foodex-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd978" />
            <stop offset="1" stopColor="#e0a52a" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill="url(#foodex-gold)" />
        <g fill="#0b0d10">
          <rect x="8.5" y="21" width="5" height="10" rx="1.2" />
          <rect x="10.4" y="17" width="1.2" height="17" rx="0.6" />
          <rect x="17.5" y="15" width="5" height="12" rx="1.2" />
          <rect x="19.4" y="11" width="1.2" height="19" rx="0.6" />
          <rect x="26.5" y="9" width="5" height="11" rx="1.2" />
          <rect x="28.4" y="6" width="1.2" height="17" rx="0.6" />
        </g>
      </svg>
      {showName && (
        <span className="tracking-tight">
          Food<span className="text-gold">Ex</span>
        </span>
      )}
    </span>
  );
}
