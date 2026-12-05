import type { MetadataRoute } from "next";

// Makes the app installable ("Add to Home screen")
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prescription Cost Optimizer",
    short_name: "Rx Optimizer",
    description: "Find cheaper medicine brands with the same generic, strength and form.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
