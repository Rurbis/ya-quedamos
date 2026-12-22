import type { Metadata, Viewport } from "next";
import { Figtree, Quicksand } from "next/font/google";
import type { ReactNode } from "react";
import { APP_NAME } from "@/components/brand/wordmark";
import { InlineScript } from "@/components/inline-script";
import { ThemeKeeper } from "@/components/theme/theme-keeper";
import { Toaster } from "@/components/ui/toaster";
import { INSTALL_SCRIPT } from "@/lib/install/install";
import { SITE_URL } from "@/lib/site-url";
import { SPLASH_SCRIPT } from "@/lib/splash/splash";
import { THEME_SCRIPT } from "@/lib/theme/theme";
import "./globals.css";

// Self-hosted at build time: the browser never contacts Google.
// Source: node_modules/next/dist/docs/app/api-reference/components/font.md → With Tailwind CSS
const figtree = Figtree({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-figtree",
});

// Only for the name "Ya Quedamos" (src/components/brand/wordmark.tsx).
const quicksand = Quicksand({
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  variable: "--font-quicksand",
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: APP_NAME,
  description:
    "Anota lo que gastan entre amigos y sabe quién le paga a quién, y cuánto. Es gratis.",
  applicationName: APP_NAME,
  // Nothing goes to search results unless its page says so: only (site) does.
  robots: { index: false, follow: false },
  // What a chat shows when somebody shares a link. The picture is src/app/opengraph-image.png.
  openGraph: { siteName: APP_NAME, locale: "es_MX", type: "website" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  // Amounts and dates are not phone numbers.
  formatDetection: { telephone: false },
};

// Browser chrome matches the canvas token of each theme (DESIGN.md). viewportFit "cover" lets the
// bottom bar reach the iPhone's home-indicator area, which env(safe-area-inset-bottom) then clears.
export const viewport: Viewport = {
  colorScheme: "light dark",
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ece1f5" },
    { media: "(prefers-color-scheme: dark)", color: "#150a24" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    // The inline script may add data-theme and data-yq-opened before React hydrates.
    <html
      lang="es-MX"
      className={`${figtree.variable} ${quicksand.variable}`}
      suppressHydrationWarning
    >
      <head>
        <InlineScript html={`${THEME_SCRIPT};${SPLASH_SCRIPT};${INSTALL_SCRIPT}`} />
      </head>
      <body className="bg-canvas font-sans text-body text-ink antialiased">
        <ThemeKeeper />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
