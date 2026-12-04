import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Baloo_2, Nunito } from "next/font/google";
import { AppStateProvider } from "@/components/app-state";
import { GameProvider } from "@/components/game";
import { Header } from "@/components/header";
import { ConciergeDock } from "@/components/concierge/ConciergeDock";
import { ServiceWorker } from "@/components/ServiceWorker";
import { World } from "@/components/World";
import { Reveal } from "@/components/Reveal";
import "./globals.css";

const baloo = Baloo_2({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-baloo", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: "Polychronis",
  description: "A voice concierge for every ceremony of your life. Many years.",
};

export const viewport: Viewport = { themeColor: "#fff3c4" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${baloo.variable} ${nunito.variable}`}>
      <body className="min-h-screen">
        <AppStateProvider>
          <GameProvider>
            <World />
            <Reveal />
            <div className="relative z-[2] mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-24 sm:px-6">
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
