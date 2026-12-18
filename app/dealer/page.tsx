import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DealerDashboard } from "@/components/DealerDashboard";
import { requireRole } from "@/lib/auth";
import { getDealerData } from "@/lib/repository";

export const metadata: Metadata = { title: "Dealer dashboard" };
export const dynamic = "force-dynamic";

export default async function DealerPage() {
  const session = await requireRole("dealer", "admin");
  if (!session) redirect("/login?next=/dealer");
  const data = await getDealerData(session);
  return <main id="top"><DealerDashboard initialInventory={data.inventory} initialInquiries={data.inquiries} sellerName={data.sellerName} initialSeller={data.seller} /></main>;
}
