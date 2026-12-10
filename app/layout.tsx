import type { Metadata, Viewport } from "next";

import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "FoodPin — 一起收藏，約好一起吃",
    template: "%s｜FoodPin",
  },
  description: "和朋友一起收藏 IG Reels 餐廳、查看美食地圖、記錄用餐心得。",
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
