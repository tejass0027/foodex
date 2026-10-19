import { Suspense } from "react";
import { PriceBoard } from "@/components/tv/PriceBoard";

export const metadata = { title: "TV 1 · Live Prices" };

export default function Tv1Page() {
  return (
    <Suspense>
      <PriceBoard screen={1} />
    </Suspense>
  );
}
