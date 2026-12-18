import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ethiopia Luxury Motors",
    short_name: "EL Motors",
    description: "Ethiopia's premium mobile-first automotive marketplace.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f7f5ef",
    theme_color: "#14231f",
    categories: ["shopping", "automotive"],
    lang: "en",
    dir: "ltr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Explore vehicles", url: "/cars", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Sell your vehicle", url: "/sell", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
