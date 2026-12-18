import type { MetadataRoute } from "next";
import { vehicles } from "@/lib/vehicles";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/cars`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/search`, changeFrequency: "weekly", priority: 0.7 },
    ...vehicles.map((vehicle) => ({ url: `${base}/cars/${vehicle.id}`, lastModified: new Date(vehicle.createdAt), changeFrequency: "daily" as const, priority: 0.8 })),
  ];
}
