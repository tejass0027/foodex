"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const SHOW_MS = 4500;

// Falling ▼ arrows: [left %, delay s, size rem]
const ARROWS: [number, number, number][] = [
  [4, 0, 5], [12, 0.5, 3.5], [21, 0.2, 6], [30, 0.9, 4], [38, 0.35, 5.5], [47, 1.1, 3.5], [55, 0.1, 6.5],
  [63, 0.7, 4.5], [71, 0.3, 5], [79, 1.0, 3.5], [87, 0.55, 6], [95, 0.15, 4.5], [8, 1.4, 4], [42, 1.6, 4.5],
  [68, 1.5, 5], [91, 1.8, 3.5],
];

/**
 * Full-screen "MARKET CRASH" moment shown on the TVs for a few seconds when a crash starts,
 * while every price rolls down to its minimum underneath.
 * `active` is null until the screen knows the time, so an already running crash doesn't replay it.
 */
export function CrashAlert({ active }: { active: boolean | null }) {
  const [previous, setPrevious] = useState(active);
  const [showing, setShowing] = useState(false);
  if (active !== previous) {
    setPrevious(active);
    if (active && previous === false) setShowing(true);
  }

  useEffect(() => {
    if (!showing) return;
    const id = setTimeout(() => setShowing(false), SHOW_MS);
    return () => clearTimeout(id);
  }, [showing]);

  return (
    <AnimatePresence>
      {showing && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Red flashes */}
          <motion.div
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgb(255_77_94/0.85),rgb(120_10_25/0.92)_55%,rgb(5_7_10/0.96))]"
            animate={{ opacity: [1, 0.55, 1, 0.6, 1] }}
            transition={{ duration: 1.6, repeat: Infinity }}
          />
          <div
            className="absolute inset-0 opacity-15"
            style={{ backgroundImage: "repeating-linear-gradient(-45deg, #000 0 1.6rem, transparent 1.6rem 3.2rem)" }}
          />

          {ARROWS.map(([left, delay, size], i) => (
            <motion.span
              key={i}
              className="absolute top-0 font-display font-bold text-down drop-shadow-[0_0_1.5rem_rgb(31_224_138/0.8)]"
              style={{ left: `${left}%`, fontSize: `${size}rem` }}
              initial={{ y: "-15vh", opacity: 0 }}
              animate={{ y: "115vh", opacity: [0, 1, 1, 0] }}
              transition={{ duration: 2.2, delay, repeat: Infinity, ease: "easeIn" }}
            >
              ▼
            </motion.span>
          ))}

          <motion.div
            className="relative flex flex-col items-center text-center"
            initial={{ scale: 0.6, y: -40 }}
            animate={{ scale: 1, y: 0, x: [0, -18, 18, -12, 12, -6, 6, 0] }}
            transition={{ scale: { type: "spring", stiffness: 260, damping: 14 }, x: { duration: 0.7, delay: 0.25 } }}
          >
            <span className="text-[9rem] leading-none">📉</span>
            <span className="mt-[1rem] font-display text-[10rem] font-bold uppercase leading-none tracking-[0.02em] text-white drop-shadow-[0_0_3rem_rgb(255_77_94/0.9)]">
              Market Crash
            </span>
            <span className="mt-[2rem] rounded-full bg-ink/85 px-[2.6rem] py-[0.9rem] font-display text-[3.2rem] font-bold text-gold">
              Every price just fell to its lowest!
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
