import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "قصر البارون Baron Palace | النادل الذكي",
  description:
    "تجربة ضيافة راقية في قصر البارون Baron Palace — اطلب من طاولتك عبر النادل الذكي وتابع طلبك لحظة بلحظة",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf7f0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="h-full">
      <body className="min-h-full bg-brand-cream text-brand-dark font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
