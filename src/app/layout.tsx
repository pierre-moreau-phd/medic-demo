import type { Metadata } from "next";
import { Fraunces, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { SiteNav } from "@/components/SiteNav";
import { CurrentUserProvider } from "@/components/current-user";

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-app-sans",
});
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-app-display",
});

export const metadata: Metadata = {
  title: "Medic Demo",
  description: "Démo MCP Ordonnance — vertical slice de Medic",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={`${sans.variable} ${display.variable} h-full`}>
      <body className="min-h-full bg-[#f6faf9] font-sans text-slate-900 antialiased">
        <CurrentUserProvider>
          <SiteNav />
          {children}
        </CurrentUserProvider>
      </body>
    </html>
  );
}
