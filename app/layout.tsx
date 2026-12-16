import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "قصر البارون Baron Palace | المنيو وطلب الطاولة",
  description:
    "تجربة ضيافة دافئة في قصر البارون Baron Palace — تصفّح الأطباق بالصوَر واطلب من أبو سليم نادلك الخاص مباشرة من طاولتك",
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
