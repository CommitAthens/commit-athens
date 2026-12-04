import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppStateProvider } from "@/components/app-state";
import { Header } from "@/components/header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Polychronis",
  description: "Plan your baptism, wedding or send-off.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream text-stone-800">
        <AppStateProvider>
          <Header />
          {children}
        </AppStateProvider>
      </body>
    </html>
  );
}
