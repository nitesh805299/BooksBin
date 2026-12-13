/**
 * Auth layout: login / register / password reset — store ke header-footer ke bina, poori screen.
 * Peeche: kitaabon ki shelf ka (dheere dheere hilta) gehra hara kamra + gradient. Shishe jaise
 * panel (liquid glass) isi ke upar tairte hain.
 */
import { BookshelfRoom } from "@/components/ui/BookshelfRoom";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="relative isolate min-h-dvh overflow-hidden bg-[#07110b] text-white">
      <div aria-hidden className="auth-drift absolute inset-[-4%] -z-20 opacity-100 saturate-[1.05] [&_svg]:size-full">
        <BookshelfRoom />
      </div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_34rem_at_8%_0%,rgba(107,127,103,0.4),transparent_62%),radial-gradient(52rem_34rem_at_100%_100%,rgba(199,203,184,0.22),transparent_62%),linear-gradient(115deg,rgba(7,17,11,0.8)_0%,rgba(15,31,23,0.5)_48%,rgba(30,58,46,0.32)_100%)]"
      />
      {children}
    </main>
  );
}
