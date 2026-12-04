import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Gloock, Hanken_Grotesk, Pixelify_Sans } from "next/font/google";
import { AppStateProvider } from "@/components/app-state";
import { GameProvider } from "@/components/game";
import { Header } from "@/components/header";
import { ConciergeDock } from "@/components/concierge/ConciergeDock";
import { Backdrop } from "@/components/Backdrop";
import "./globals.css";

const gloock = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-gloock", display: "swap" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken", display: "swap" });
const pixel = Pixelify_Sans({ subsets: ["latin"], variable: "--font-pixel", display: "swap" });

export const metadata: Metadata = {
  title: "Polychronis",
  description: "Your five-star concierge for every ceremony of your life. Many years.",
};

export const viewport: Viewport = { themeColor: "#FFF9F2" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${gloock.variable} ${hanken.variable} ${pixel.variable}`}>
      <body className="min-h-screen">
        <AppStateProvider>
          <GameProvider>
            <Backdrop />
            <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[30rem] flex-col px-4 pb-24">
              <Header />
              {children}
            </div>
            <ConciergeDock />
          </GameProvider>
        </AppStateProvider>
      </body>
    </html>
  );
}
