import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { InlineScript } from "@/components/inline-script";
import { ThemeKeeper } from "@/components/theme/theme-keeper";
import { Toaster } from "@/components/ui/toaster";
import { THEME_SCRIPT } from "@/lib/theme/theme";
import "./globals.css";

// Self-hosted at build time: the browser never contacts Google.
// Source: node_modules/next/dist/docs/app/api-reference/components/font.md → With Tailwind CSS
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Ya Quedamos",
  description: "Divide gastos con tus amigos, gratis.",
};

// Browser chrome matches the canvas token of each theme (DESIGN.md). viewportFit "cover" lets the
// bottom bar reach the iPhone's home-indicator area, which env(safe-area-inset-bottom) then clears.
export const viewport: Viewport = {
  colorScheme: "light dark",
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1330" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    // The inline theme script may add data-theme before React hydrates.
    <html lang="es-MX" className={inter.variable} suppressHydrationWarning>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="bg-canvas font-sans text-body text-ink antialiased">
        <ThemeKeeper />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
