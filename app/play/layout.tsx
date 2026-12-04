import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "The Daily Scroll | Reader",
};

// Stop pinch zoom and double-tap zoom on the controller.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0a0a0a",
};

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
