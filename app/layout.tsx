import type { Metadata, Viewport } from "next";

import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/lib/constants/brand";
import { siteUrl } from "@/lib/env";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} ${BRAND.englishName} — ${BRAND.tagline}`,
    template: `%s｜${BRAND.name}`,
  },
  description: BRAND.description,
  applicationName: BRAND.name,
  metadataBase: new URL(siteUrl),
  openGraph: {
    siteName: `${BRAND.name} ${BRAND.englishName}`,
    title: `${BRAND.name} ${BRAND.englishName} — ${BRAND.tagline}`,
    description: BRAND.description,
    locale: "zh_TW",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#f7f4ee",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant-TW">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
