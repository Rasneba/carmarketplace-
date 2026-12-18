import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryView } from "@/components/InventoryView";
import { Footer } from "@/components/Footer";
import { VehicleCardSkeleton } from "@/components/VehicleCard";

export const metadata: Metadata = { title: "Explore exceptional vehicles", description: "Search premium vehicles across Ethiopia with clear ETB pricing, verified sellers, and flexible filters." };

export default function CarsPage() {
  return <main className="inventory-page" id="top"><Suspense fallback={<div className="container inventory-grid" aria-label="Loading vehicles">{Array.from({ length: 6 }, (_, index) => <VehicleCardSkeleton key={index} />)}</div>}><InventoryView /></Suspense><Footer /></main>;
}
