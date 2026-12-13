/**
 * Store layout: customer ke saare pages (home, shop, cart, account...) header aur footer ke saath.
 * Admin pages ka apna alag layout hai (app/admin/layout.tsx).
 */
import { CartDrawer } from "@/components/cart/CartDrawer";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { getCachedCategories } from "@/services/catalogue.cached";

export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const categories = await getCachedCategories();
  return (
    <>
      <SmoothScroll />
      <SiteHeader categories={categories} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter categories={categories} />
      <CartDrawer />
    </>
  );
}
