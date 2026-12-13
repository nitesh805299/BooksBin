import { AccountNav } from "@/components/account/AccountNav";
import { RequireAuth } from "@/components/auth/RequireAuth";

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="mx-auto max-w-[1240px] px-5 pt-10 sm:pt-14">
      <RequireAuth>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[13rem_1fr] lg:gap-16">
          <AccountNav />
          <div className="min-w-0">{children}</div>
        </div>
      </RequireAuth>
    </div>
  );
}
