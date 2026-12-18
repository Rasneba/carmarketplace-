import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { FavoritesProvider } from "@/components/FavoritesProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const manrope = localFont({
  src: [{ path: "./fonts/manrope-latin-variable.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-manrope",
  display: "swap",
  preload: true,
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const newsreader = localFont({
  src: [
    { path: "./fonts/newsreader-latin-variable.woff2", weight: "200 800", style: "normal" },
    { path: "./fonts/newsreader-latin-variable-italic.woff2", weight: "200 800", style: "italic" },
  ],
  variable: "--font-newsreader",
  display: "swap",
  preload: true,
  fallback: ["Georgia", "serif"],
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "Ethiopia Luxury Motors | Exceptional cars, thoughtfully found", template: "%s | Ethiopia Luxury Motors" },
  description: "Discover exceptional vehicles from verified sellers across Ethiopia. Clear ETB pricing, detailed listings, and a premium mobile-first marketplace.",
  applicationName: "Ethiopia Luxury Motors",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "EL Motors" },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
  openGraph: { title: "Ethiopia Luxury Motors", description: "Exceptional cars. Thoughtfully found.", type: "website", images: ["/images/hero-g-wagon.jpg"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5ef" },
    { media: "(prefers-color-scheme: dark)", color: "#14231f" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${manrope.variable} ${newsreader.variable}`}>
      <body>
        <FavoritesProvider>
          <a className="skip-link" href="#main-content">Skip to main content</a>
          <Header />
          <div className="site-main" id="main-content" tabIndex={-1}>{children}</div>
          <BottomNav />
          <ServiceWorkerRegister />
        </FavoritesProvider>
      </body>
    </html>
  );
}
