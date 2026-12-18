import type { Metadata } from "next";
import { SellWizard } from "@/components/SellWizard";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = { title: "Sell your vehicle", description: "Create a detailed vehicle listing from your phone with an eight-step wizard, photo compression, and autosave drafts." };

export default function SellPage() {
  return <main id="top"><SellWizard /><Footer /></main>;
}
