"use client";

/**
 * Smooth scrolling (Lenis library).
 *
 * Mouse wheel ka scroll "jhatke" mein aata hai (har notch par ~100px ka jump). Lenis us jump ko
 * pakad kar page ko dheere-dheere us jagah tak le jaata hai, isliye scroll makkhan jaisa lagta hai.
 * Page ab bhi browser ka asli scroll hi use karta hai (koi nakli transform nahi), to sticky header,
 * scroll-linked animations aur keyboard/scrollbar sab pehle jaise chalte hain.
 *
 * - Phone/touch par browser ka apna scroll pehle se smooth hai, wahan Lenis kuch nahi badalta.
 * - OS mein "reduce motion" on ho to Lenis khud smoothing band kar deta hai.
 * - Jab koi drawer/overlay `body { overflow: hidden }` lagata hai (bag, search, quick view),
 *   to peeche ka page scroll rok dete hain; overlay ke andar ka scroll chalta rehta hai.
 */
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

export function SmoothScroll() {
  // usePathname ko Suspense chahiye (CartDrawer jaisa hi pattern).
  return (
    <Suspense>
      <SmoothScrollInner />
    </Suspense>
  );
}

function SmoothScrollInner() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true, // Lenis apna animation loop khud chalata hai
      anchors: true, // "#reviews" jaise links bhi smooth scroll hon
      allowNestedScroll: true, // andar ke scroll wale dabbe (drawer, search results) apna scroll khud karein
      stopInertiaOnNavigate: true, // doosre page ka link dabate hi purana scroll ruk jaaye
    });
    lenisRef.current = lenis;

    // Overlay khula hai? (body par overflow: hidden) -> page ka scroll roko.
    const syncLock = () => {
      if (document.body.style.overflow === "hidden") lenis.stop();
      else lenis.start();
    };
    syncLock();
    const observer = new MutationObserver(syncLock);
    observer.observe(document.body, { attributes: true, attributeFilter: ["style"] });

    return () => {
      observer.disconnect();
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Naya page: Next.js khud upar scroll karta hai — Lenis purani jagah ki taraf na kheenche.
  useEffect(() => {
    lenisRef.current?.reset();
  }, [pathname]);

  return null;
}
