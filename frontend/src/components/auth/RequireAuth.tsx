"use client";

/**
 * Sirf signed-in users ke pages ko lapet-ta hai. Sign-in na ho to login par bhejta hai.
 * (Asli suraksha backend par hai — yeh sirf achha experience dene ke liye hai.)
 */
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import { Spinner } from "@/components/ui/States";

export function RequireAuth(props: { children: ReactNode; admin?: boolean }) {
  // usePathname() runtime value hai — Suspense ke andar rakhna zaroori (Next.js 16 prerendering).
  return (
    <Suspense fallback={<Spinner />}>
      <Guard {...props} />
    </Suspense>
  );
}

function Guard({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, authLoading } = useStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (admin && user.role !== "ADMIN") router.replace("/");
  }, [admin, authLoading, pathname, router, user]);

  if (authLoading || !user || (admin && user.role !== "ADMIN")) return <Spinner />;
  return <>{children}</>;
}
