import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { requireDemoRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requireDemoRole("admin");
  if (!session) redirect("/login?next=/admin");
  return <main id="top"><AdminDashboard /></main>;
}
