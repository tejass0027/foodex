import { Suspense } from "react";
import { PriceBoard } from "@/components/tv/PriceBoard";

export const metadata = { title: "Full Menu · Live Prices" };

export default function TvAllPage() {
  return (
    <Suspense>
      <PriceBoard screen="all" />
    </Suspense>
  );
}
