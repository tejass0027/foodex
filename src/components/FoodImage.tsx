"use client";

import { useState } from "react";

/** Food photo with rounded corners; falls back to a tasteful tile if the image can't load. */
export function FoodImage({ src, name, className = "" }: { src: string | null; name: string; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src && failedSrc !== src;
  return (
    <div className={`relative overflow-hidden bg-panel-2 shadow-[0_0.6rem_1.8rem_rgb(0_0_0/0.45)] ${className}`}>
      {showImage ? (
        // Plain <img>: photos may come from any host (Supabase Storage, links pasted in admin).
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" onError={() => setFailedSrc(src)} draggable={false} />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-gold/25 via-panel-2 to-panel">
          <span className="font-display text-[2.5em] font-bold text-gold/80">{name.slice(0, 1)}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10" />
    </div>
  );
}
