import type { Metadata } from "next";
import { SellWizard } from "@/components/SellWizard";
import { Footer } from "@/components/Footer";
import { getDemoSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Sell your vehicle", description: "Create a detailed vehicle listing from your phone with an eight-step wizard, photo compression, and autosave drafts." };
export const dynamic = "force-dynamic";

export default async function SellPage() {
  const session = await getDemoSession();
  const canSubmit = session?.role === "dealer" || session?.role === "admin" || session?.accountType === "individual_seller";
  return <main id="top"><SellWizard canSubmit={canSubmit} initialSellerName={session?.name || ""} initialEmail={session?.email || ""} /><Footer /></main>;
}
