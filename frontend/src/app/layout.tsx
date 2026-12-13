import type { Metadata, Viewport } from "next";
import { Caveat, Inter_Tight, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import "./globals.css";

// Fonts build ke time download hoke apne server se serve hote hain (Google ko request nahi jaati).
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Sirf haath se likhe notes ke liye (Reelmark prompt se).
const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["600"],
  display: "swap",
});

// Hindi sahitya section ke bade wordmark ke liye (Devanagari serif).
const deva = Tiro_Devanagari_Hindi({
  variable: "--font-deva",
  subsets: ["devanagari"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "BooksBin — an online bookshop for India", template: "%s | BooksBin" },
  description: "Six hundred carefully chosen books, from Premchand to Atomic Habits. Delivered across India, with cash on delivery.",
  icons: { icon: "/favicon.ico" },
};

export const viewport: Viewport = {
  themeColor: "#1e3a2e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${newsreader.variable} ${interTight.variable} ${caveat.variable} ${deva.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only z-[100] rounded-full bg-pine px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Skip to content
        </a>
        <ToastProvider>
          <StoreProvider>{children}</StoreProvider>
          <div aria-hidden className="paper-grain" />
        </ToastProvider>
      </body>
    </html>
  );
}
