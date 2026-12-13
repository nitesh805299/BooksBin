import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/AuthForms";
import { AuthShell } from "@/components/auth/AuthShell";

export const metadata: Metadata = { title: "Create an account" };

export default function Page() {
  return (
    <AuthShell mode="register" title="Create your account" description="Save books for later, check out faster and track your orders.">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
