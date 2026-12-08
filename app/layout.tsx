import type { Metadata, Viewport } from "next";
import {
  BRAND_BLACK,
  CONTACT_EMAIL,
  GOOGLE_TAG_ID,
  SERVICES,
  SITE_COUNTRY_CODE,
  SITE_DESCRIPTION,
  SITE_LOCALITY,
  SITE_NAME,
  SITE_REGION,
  SITE_SHORT_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site";

// Only production builds report to Google Analytics, so `npm run dev` traffic stays out of the data.
const loadGoogleTag = process.env.NODE_ENV === "production";
import localFont from "next/font/local";
import { Syne, Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import SmoothScroll from "@/components/SmoothScroll";

const rokiest = localFont({
  src: [
    // Only the weights used on the site (font-extrabold, font-[950]); WOFF2 = same glyphs, smaller files.
    { path: "./fonts/rokiest/Rokiest-Extrabold.woff2", weight: "800", style: "normal" },
    { path: "./fonts/rokiest/Rokiest-Extrablack.woff2", weight: "950", style: "normal" },
  ],
  variable: "--font-rokiest",
  display: "block",
});

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  display: "block",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "block",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "FlowNex",
    "FlowNex Solutions",
    "business automation",
    "workflow automation",
    "business systems",
    "digital transformation",
    "AI for business",
    "CRM",
    "reporting and business intelligence",
    "custom business tools",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  formatDetection: { email: false, address: false, telephone: false },
  category: "business",
};

export const viewport: Viewport = {
  themeColor: BRAND_BLACK,
  colorScheme: "dark",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: SITE_SHORT_NAME,
      url: SITE_URL,
      // PNG (public/logo.png, 512x512, rendered from app/icon.svg): Google handles raster logos more reliably than SVG.
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
      image: `${SITE_URL}/logo.png`,
      email: CONTACT_EMAIL,
      description: SITE_DESCRIPTION,
      address: {
        "@type": "PostalAddress",
        addressLocality: SITE_LOCALITY,
        addressRegion: SITE_REGION,
        addressCountry: SITE_COUNTRY_CODE,
      },
      contactPoint: [{ "@type": "ContactPoint", contactType: "sales", email: CONTACT_EMAIL, url: `${SITE_URL}/schedule` }],
      knowsAbout: SERVICES,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
    },
  ],
};

const stripExtensionAttrs = `
(() => {
  const attrs = ["bis_skin_checked"];

  const stripFrom = (root) => {
    if (!root || !root.querySelectorAll) return;
    for (const attr of attrs) {
      root.querySelectorAll(\`[\${attr}]\`).forEach((el) => el.removeAttribute(attr));
    }
  };

  const stripNode = (node) => {
    if (!node || node.nodeType !== 1) return;
    for (const attr of attrs) {
      node.removeAttribute?.(attr);
    }
    stripFrom(node);
  };

  const run = () => {
    stripFrom(document.documentElement);
    stripFrom(document.body);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          stripNode(node);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    window.addEventListener("load", () => observer.disconnect(), { once: true });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();
`;

import AnimatedBackground from "@/components/AnimatedBackground";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${rokiest.variable} ${syne.variable} ${jakarta.variable} dark`}
    >
      <head>
        {loadGoogleTag && (
          <>
            {/* Google tag (GA4 via GTM container) */}
            <Script id="google-tag-init" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
            </Script>
            <Script
              id="google-tag"
              src={`https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`}
              strategy="afterInteractive"
            />
          </>
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <Script id="strip-extension-attrs" strategy="beforeInteractive">
          {stripExtensionAttrs}
        </Script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (typeof window !== 'undefined') {
                if (window.history) {
                  window.history.scrollRestoration = 'manual';
                }
                window.scrollTo(0, 0);
              }
            `,
          }}
        />
      </head>
      <body
        suppressHydrationWarning
        className="text-flownex-white antialiased selection:bg-flownex-pink selection:text-white min-h-screen relative bg-transparent"
      >
        <AnimatedBackground />
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
