import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Polychronis",
    short_name: "Polychronis",
    start_url: "/",
    display: "standalone",
    theme_color: "#FFF9F2",
    background_color: "oklch(0.17 0.045 300)",
    icons: [
      { src: "/icons/polychronis-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/polychronis-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/polychronis-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
