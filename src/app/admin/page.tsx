import { Suspense } from "react";
import { AdminApp } from "@/components/admin/AdminApp";
import { AppLoading, RequireRole } from "@/components/RequireRole";

export const metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <RequireRole role="admin" returnTo="/admin">
        <AdminApp />
      </RequireRole>
    </Suspense>
  );
}
