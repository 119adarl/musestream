import type { Language } from "@/lib/i18n/languages";
import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display } from "next/font/google";
import "./globals.css";
import { env } from "@/lib/env";
import { I18nProvider } from "@/lib/i18n/context";
import { MobileProvider } from "@/components/mobile-provider";
import { ErrorBoundary } from "@/components/error-boundary";
import { OfflineIndicator } from "@/components/offline-indicator";
import { AccessibilityProvider } from "@/lib/accessibility/context";
import { SkipToMainContent } from "@/lib/accessibility/screen-reader-utils";
import { MobileFrame } from "@/components/mobile-frame";
import { HtmlLangSync } from "@/components/html-lang-sync";
import { ServiceWorkerProvider } from "@/components/sw-provider";
import { AuthProvider } from "@/components/auth-provider";
import {
  SITE_NAME,
  SITE_TAGLINE,
  SITE_DESCRIPTION,
  SITE_URL,
  SITE_LOCALE,
  SITE_TWITTER_HANDLE,
  DEFAULT_OG_IMAGE,
} from "@/lib/seo/config";
import { organizationSchema, websiteSchema } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap", // CLS optimization: prevent layout shift from font loading
});

const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  manifest: "/manifest.json",
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_TWITTER_HANDLE,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large" as const,
    "max-video-preview": -1,
  },
  verification: {
    google: env.GOOGLE_SITE_VERIFICATION || undefined,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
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
      <head>
        {/* Preconnect to critical origins for LCP optimization */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* DNS prefetch for third-party services */}
        <link rel="dns-prefetch" href="https://upload.wikimedia.org" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        {/* Global structured data: Organization + WebSite with sitelinks search */}
        <JsonLd data={[organizationSchema(), websiteSchema()]} />
      </head>
      <body
        className={`${dmSans.variable} ${dmSerif.variable} font-sans antialiased mobile-only`}
      >
        <ErrorBoundary>
          <AuthProvider>
            <ServiceWorkerProvider>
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
            </ServiceWorkerProvider>
          </AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
