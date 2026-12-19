import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "دیجی‌استگرام | کشف چیزهای دوست‌داشتنی",
  description: "فید اجتماعی محصولات دیجی‌کالا؛ بگرد، ذخیره کن و محصول بعدی‌ات را پیدا کن.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
