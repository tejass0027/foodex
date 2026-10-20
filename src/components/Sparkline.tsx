import type { PricePoint } from "@/lib/types";

/** Tiny price chart. Red when the line ends higher than it started, green when lower. */
export function Sparkline({ points, className = "", red = false }: { points: PricePoint[]; className?: string; red?: boolean }) {
  if (points.length < 2) return null;
  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min || 1;
  const coords = prices.map((p, i) => [(i / (prices.length - 1)) * 100, 28 - ((p - min) / range) * 24]);
  const line = coords.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const rising = prices[prices.length - 1] > prices[0];
  const falling = prices[prices.length - 1] < prices[0];
  const color = red || rising ? "var(--color-up)" : falling ? "var(--color-down)" : "var(--color-muted)";
  const id = `spark-${red || rising ? "up" : falling ? "down" : "flat"}`;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,30 ${line} 100,30`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
