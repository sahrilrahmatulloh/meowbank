import type { Metadata, Viewport } from "next";
import "./globals.css";

import DemoBanner from "@/components/DemoBanner";
import ThemeProvider from "@/components/ThemeProvider";
import { DEMO_LABEL } from "@/lib/config";

// Penanda demo juga di judul tab (PRD 5.3).
export const metadata: Metadata = {
  title: {
    default: `MeowBank — ${DEMO_LABEL}`,
    template: `%s | MeowBank — ${DEMO_LABEL}`,
  },
  description: `MeowBank adalah ${DEMO_LABEL.toLowerCase()}: login, saldo, transfer, dan mutasi tiruan untuk latihan test manual, automation UI, dan API.`,
  // Bank demo tidak perlu diindeks mesin pencari, agar tidak dikira bank sungguhan.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <DemoBanner />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
