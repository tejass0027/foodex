"use client";

import { motion } from "framer-motion";
import { formatPrice } from "@/lib/market";

/** A price whose digits roll like an odometer when the value changes. Sized by font-size. */
export function RollingPrice({ value, className = "" }: { value: number; className?: string }) {
  const text = formatPrice(value);
  const chars = text.split("");
  return (
    <span className={`tabular inline-flex items-start leading-none ${className}`} role="text" aria-label={text}>
      {chars.map((ch, i) => {
        // Key from the right so the last digit keeps its slot when the number grows.
        const slot = chars.length - i;
        return /\d/.test(ch) ? (
          <Digit key={`d${slot}`} digit={Number(ch)} />
        ) : (
          <span key={`c${slot}${ch}`} className={ch === "₹" ? "mr-[0.04em] text-[0.82em] leading-[1.22]" : ""}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Digit({ digit }: { digit: number }) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden" aria-hidden>
      <motion.span
        className="flex flex-col"
        initial={false}
        animate={{ y: `${-digit * 10}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 22, mass: 0.9 }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1em] leading-none">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}
