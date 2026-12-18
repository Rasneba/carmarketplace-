import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchExperience } from "@/components/SearchExperience";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = { title: "Search vehicles", description: "Find your next vehicle by brand, model, price, year, location, and condition." };

export default function SearchPage() {
  return <main id="top"><Suspense fallback={<div className="container page-loading">Loading search…</div>}><SearchExperience /></Suspense><Footer /></main>;
}
