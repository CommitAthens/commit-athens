import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Gloock, Hanken_Grotesk, UnifrakturCook } from "next/font/google";
import { AppStateProvider } from "@/components/app-state";
import { GameProvider } from "@/components/game";
import { Header } from "@/components/header";
import { ConciergeDock } from "@/components/concierge/ConciergeDock";
import { Backdrop } from "@/components/Backdrop";
import { Snow } from "@/components/Festive";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock", display: "swap" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken", display: "swap" });
const gothic = UnifrakturCook({ subsets: ["latin"], weight: "700", variable: "--font-blackletter", display: "swap" });

export const metadata: Metadata = {
  title: "Polychronis",
  description: "Your five-star concierge for every ceremony of your life. Many years.",
};

export const viewport: Viewport = { themeColor: "#FFF9F2" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${gloock.variable} ${hanken.variable} ${gothic.variable}`}>
      <body className="min-h-screen">
        <AppStateProvider>
          <GameProvider>
            <Backdrop />
            <Snow />
            <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-24 sm:px-6">
              <Header />
              {children}
            </div>
            <ConciergeDock />
          </GameProvider>
        </AppStateProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
