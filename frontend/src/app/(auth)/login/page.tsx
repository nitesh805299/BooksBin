import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/AuthForms";
import { AuthShell } from "@/components/auth/AuthShell";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <AuthShell mode="login" title="Sign in" description="Pick up where you left off: your bag, wishlist and orders.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
