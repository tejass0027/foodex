import { Suspense } from "react";
import { KitchenApp } from "@/components/kitchen/KitchenApp";
import { AppLoading, RequireRole } from "@/components/RequireRole";

export const metadata = { title: "Kitchen" };

export default function KitchenPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <RequireRole role="staff" returnTo="/kitchen">
        <KitchenApp />
      </RequireRole>
    </Suspense>
  );
}
