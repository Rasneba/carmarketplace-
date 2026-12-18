"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, ExternalLink, ShieldCheck, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type DashboardTab = { id: string; label: string; icon: LucideIcon };

export function DashboardShell({ role, title, subtitle, tabs, activeTab, onTabChange, actions, children }: { role: "Dealer" | "Admin"; title: string; subtitle: string; tabs: DashboardTab[]; activeTab: string; onTabChange: (id: string) => void; actions?: React.ReactNode; children: React.ReactNode }) {
  const [notifications, setNotifications] = useState(false);
  return (
    <div className="dashboard-app">
      <aside className="dashboard-sidebar"><div className="dashboard-sidebar-brand"><span>ELM</span><div><strong>ETHIOPIA</strong><small>LUXURY MOTORS</small></div></div><div className="dashboard-portal-label">{role.toUpperCase()} PORTAL</div><nav aria-label={`${role} dashboard navigation`}>{tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={cn(activeTab === id && "active")} onClick={() => onTabChange(id)} aria-current={activeTab === id ? "page" : undefined}><Icon size={19} /><span>{label}</span></button>)}</nav><div className="dashboard-sidebar-bottom"><Link href="/"><ExternalLink size={17} /> View marketplace</Link><div><ShieldCheck size={18} /><span><strong>Demo {role.toLowerCase()}</strong><small>Server-verified session</small></span></div></div></aside>
      <div className="dashboard-main">
        <header className="dashboard-header"><div><p className="eyebrow">{role.toUpperCase()} WORKSPACE</p><h1>{title}</h1><p>{subtitle}</p></div><div className="dashboard-header-actions">{actions}<div className="dashboard-notifications"><button type="button" className="icon-button" onClick={() => setNotifications((current) => !current)} aria-label="Open notifications" aria-expanded={notifications}><Bell size={20} /><span>3</span></button>{notifications && <div className="notification-popover"><div><strong>Notifications</strong><button type="button" className="icon-button" onClick={() => setNotifications(false)} aria-label="Close notifications"><X size={18} /></button></div><p><strong>New demo inquiry</strong><span>Toyota Land Cruiser · 10 min ago</span></p><p><strong>Listing needs review</strong><span>BMW M4 · 1 hour ago</span></p><p><strong>Weekly report is ready</strong><span>Performance summary · Yesterday</span></p><small>Illustrative notifications only</small></div>}</div></div></header>
        <nav className="dashboard-mobile-tabs" aria-label={`${role} dashboard sections`}>{tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={cn(activeTab === id && "active")} onClick={() => onTabChange(id)} aria-current={activeTab === id ? "page" : undefined}><Icon size={17} /><span>{label}</span></button>)}</nav>
        <div className="dashboard-content">{children}</div>
        <footer className="dashboard-demo-footer">Demo workspace · changes are validated by role-checked routes but are not persisted.</footer>
      </div>
    </div>
  );
}
