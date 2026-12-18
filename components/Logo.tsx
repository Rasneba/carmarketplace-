import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ light = false, compact = false, className }: { light?: boolean; compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("brand", light && "brand-light", compact && "brand-compact", className)} aria-label="Ethiopia Luxury Motors home">
      <svg className="brand-mark" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="42" height="42" rx="12" stroke="currentColor" strokeWidth="1.5" />
        <path d="M11 30V14h12M11 22h10M25 14h8v16H15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M28 22h5M28 26h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="brand-type">
        <span className="brand-country">ETHIOPIA</span>
        <span className="brand-name">LUXURY MOTORS</span>
      </span>
    </Link>
  );
}
