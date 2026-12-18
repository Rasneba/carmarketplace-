import Link from "next/link";
import { ArrowUpRight, Mail, MapPin } from "lucide-react";
import { Logo } from "./Logo";
import { DEMO_NOTICE } from "@/lib/vehicles";

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo light />
            <p>A more considered way to discover, buy, and sell exceptional vehicles in Ethiopia.</p>
            <span className="footer-location"><MapPin size={16} /> Addis Ababa, Ethiopia</span>
          </div>
          <div className="footer-column"><h3>Explore</h3><Link href="/cars">All vehicles</Link><Link href="/search">Advanced search</Link><Link href="/#brands">Popular brands</Link><Link href="/favorites">Saved vehicles</Link></div>
          <div className="footer-column"><h3>Marketplace</h3><Link href="/sell">Sell your vehicle</Link><Link href="/dealer">Dealer portal</Link><Link href="/#dealerships">Verified dealers</Link><Link href="/account">My account</Link></div>
          <div className="footer-column"><h3>Get in touch</h3><a href="mailto:hello@example.com"><Mail size={15} /> hello@example.com</a><span>Sun–Fri · 09:00–18:00 EAT</span><div className="footer-socials"><a href="https://www.instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram"><span aria-hidden="true">IG</span></a><a href="https://www.linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn"><span aria-hidden="true">in</span></a></div></div>
        </div>
        <div className="footer-demo">{DEMO_NOTICE}</div>
        <div className="footer-bottom"><span>© 2026 Ethiopia Luxury Motors</span><div><Link href="/offline">Offline information</Link><Link href="/admin">Admin</Link></div><Link href="#top" className="back-to-top">Back to top <ArrowUpRight size={15} /></Link></div>
      </div>
    </footer>
  );
}
