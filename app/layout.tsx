import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "CONTABILITÀ AI · Spazio di lavoro",
  description: "Assistente personale per contabilità, amministrazione e fiscalità.",
  applicationName: "CONTABILITÀ AI",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#163e34" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="it"><body>{children}</body></html>;
}
