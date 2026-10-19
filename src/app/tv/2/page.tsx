import { Suspense } from "react";
import { PriceBoard } from "@/components/tv/PriceBoard";

export const metadata = { title: "TV 2 · Live Prices" };

export default function Tv2Page() {
  return (
    <Suspense>
      <PriceBoard screen={2} />
    </Suspense>
  );
}
