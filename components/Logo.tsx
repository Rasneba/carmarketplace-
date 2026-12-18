import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ light = false, compact = false, className }: { light?: boolean; compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("brand", light && "brand-light", compact && "brand-compact", className)} aria-label="NATA CARS home">
      <Image className="brand-mark" src={light ? "/images/nata-cars-mark-light.png" : "/images/nata-cars-mark.png"} alt="" width={44} height={44} sizes="44px" />
      <span className="brand-type">
        <span className="brand-country">NATA</span>
        <span className="brand-name">CARS</span>
      </span>
    </Link>
  );
}
