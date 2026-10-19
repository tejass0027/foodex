import { Suspense } from "react";
import { CounterApp } from "@/components/counter/CounterApp";
import { AppLoading, RequireRole } from "@/components/RequireRole";

export const metadata = { title: "Counter" };

export default function CounterPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <RequireRole role="staff" returnTo="/counter">
        <CounterApp />
      </RequireRole>
    </Suspense>
  );
}
