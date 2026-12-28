import { siteOrigin } from '@/lib/seo';
import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { Toaster } from "@/components/ui/toaster";
import { AppProvider } from "@/store/PropertyContext";
import { cn } from "@/lib/utils";

import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: "PropFinder - Find your perfect home", template: "%s | PropFinder" },
  description: "Curated listings for modern living",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body id="top"
        className={cn(
          plusJakartaSans.variable,
          "min-h-screen bg-cream font-sans antialiased",
        )}
      >
        <SessionProvider>
          <AppProvider>
            <div className="flex min-h-screen flex-col">
              <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:p-3">
                Skip to content
              </a>
              <Navbar />
              <main id="main-content" tabIndex={-1} className="flex-1 scroll-mt-20">{children}</main>
              <Footer />
            </div>
            <Toaster />
          </AppProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
