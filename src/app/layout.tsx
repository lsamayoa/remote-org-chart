import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import "@xyflow/react/dist/base.css";
import "./globals.css";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });

export const metadata: Metadata = {
  ...t.page,
  // This is employee data, so it stays out of search engines even though the demo is public.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={t.lang} dir={t.dir} data-theme="light" className={instrument.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
