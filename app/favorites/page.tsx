import type { Metadata } from "next";
import { FavoritesView } from "@/components/FavoritesView";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = { title: "Saved vehicles" };

export default function FavoritesPage() {
  return <main id="top"><FavoritesView /><Footer /></main>;
}
