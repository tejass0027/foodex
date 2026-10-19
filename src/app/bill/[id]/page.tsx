import { Suspense } from "react";
import { BillView } from "@/components/BillView";
import { AppLoading, RequireRole } from "@/components/RequireRole";

export const metadata = { title: "Bill" };

export default function BillPage({ params }: PageProps<"/bill/[id]">) {
  return (
    <Suspense fallback={<AppLoading />}>
      <Bill params={params} />
    </Suspense>
  );
}

async function Bill({ params }: { params: PageProps<"/bill/[id]">["params"] }) {
  const { id } = await params;
  return (
    <RequireRole role="staff" returnTo={`/bill/${id}`}>
      <BillView id={id} />
    </RequireRole>
  );
}
