import { Suspense } from "react";
import { LoginForm } from "./LoginForm";
import { AppLoading } from "@/components/RequireRole";

export const metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <LoginForm />
    </Suspense>
  );
}
