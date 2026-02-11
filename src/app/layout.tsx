import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n/context";
import { MobileProvider } from "@/components/mobile-provider";
import { ErrorBoundary } from "@/components/error-boundary";
import { OfflineIndicator } from "@/components/offline-indicator";
import { AccessibilityProvider } from "@/lib/accessibility/context";
import { SkipToMainContent } from "@/lib/accessibility/screen-reader-utils";
import { MobileFrame } from "@/components/mobile-frame";
import { HtmlLangSync } from "@/components/html-lang-sync";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "MuseStream",
  description:
    "Audio tours for museums. Put on headphones, pick a museum, and start walking.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#2d2a27" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${dmSans.variable} ${dmSerif.variable} font-sans antialiased mobile-only`}
      >
        <ErrorBoundary>
          <MobileProvider>
            <AccessibilityProvider>
              <I18nProvider>
                <HtmlLangSync />
                <MobileFrame>
                  <SkipToMainContent />
                  <OfflineIndicator />
                  <main id="main-content" tabIndex={-1}>
                    {children}
                  </main>
                </MobileFrame>
              </I18nProvider>
            </AccessibilityProvider>
          </MobileProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
