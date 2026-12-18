"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { BarChart3, Car, CheckCircle2, Clock, Edit3, ExternalLink, Eye, ImagePlus, LayoutDashboard, MessageSquare, Plus, Search, Send, TrendingUp } from "lucide-react";
import { DashboardShell, type DashboardTab } from "./DashboardShell";
import { MobileSheet } from "./MobileSheet";
import { formatMileage, formatPrice } from "@/lib/vehicles";
import type { DealerInventoryItem, DealerInquiry } from "@/lib/repository";
import { cn } from "@/lib/utils";

const tabs: DashboardTab[] = [{ id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "inventory", label: "Inventory", icon: Car }, { id: "inquiries", label: "Inquiries", icon: MessageSquare }, { id: "performance", label: "Performance", icon: BarChart3 }];
type InventoryItem = DealerInventoryItem;
type Inquiry = DealerInquiry;

export function DealerDashboard({ initialInventory, initialInquiries, sellerName }: { initialInventory: DealerInventoryItem[]; initialInquiries: DealerInquiry[]; sellerName: string }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [inventory, setInventory] = useState(initialInventory);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editMileage, setEditMileage] = useState("");
  const [selectedInquiry, setSelectedInquiry] = useState<Inquiry | null>(null);
  const [response, setResponse] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 5000); return () => window.clearTimeout(timer); }, [notice]);
  const filteredInventory = useMemo(() => inventory.filter((item) => `${item.vehicle.brand} ${item.vehicle.model}`.toLowerCase().includes(query.toLowerCase()) && (statusFilter === "All" || item.status === statusFilter)), [inventory, query, statusFilter]);
  const newInquiries = inquiries.filter((inquiry) => inquiry.status === "New").length;
  const notifications = [
    ...inquiries.filter((inquiry) => inquiry.status === "New").slice(0, 3).map((inquiry) => ({ title: "New saved inquiry", detail: `${inquiry.vehicle} · ${inquiry.time}` })),
    ...inventory.filter((item) => item.status === "Pending").slice(0, 2).map((item) => ({ title: "Listing awaiting moderation", detail: `${item.vehicle.brand} ${item.vehicle.model}` })),
  ];
  const totalViews = inventory.reduce((total, item) => total + item.views, 0);
  const totalInquiries = inventory.reduce((total, item) => total + item.inquiries, 0);
  const conversion = totalViews ? (totalInquiries / totalViews * 100).toFixed(1) : "0.0";
  const chart = inventory.slice(0, 7);
  const maximumViews = Math.max(1, ...chart.map((item) => item.views));

  async function dealerAction(payload: Record<string, unknown>) {
    const result = await fetch("/api/dealer/actions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error || "The action could not be completed.");
    return data;
  }

  async function updateAvailability(item: InventoryItem, status: string) {
    setBusy(item.vehicle.id);
    try {
      await dealerAction({ action: "availability", vehicleId: item.vehicle.id, status });
      setInventory((current) => current.map((entry) => entry.vehicle.id === item.vehicle.id ? { ...entry, status } : entry));
      setNotice(`${item.vehicle.model} marked ${status}. Saved to PostgreSQL.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Update failed."); }
    finally { setBusy(""); }
  }

  function openEdit(item: InventoryItem) {
    setEditItem(item);
    setEditPrice(String(item.price));
    setEditMileage(String(item.mileage));
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editItem) return;
    setBusy("edit");
    try {
      await dealerAction({ action: "edit", vehicleId: editItem.vehicle.id, price: Number(editPrice), mileage: Number(editMileage) });
      setInventory((current) => current.map((entry) => entry.vehicle.id === editItem.vehicle.id ? { ...entry, price: Number(editPrice), mileage: Number(editMileage) } : entry));
      setEditItem(null);
      setNotice("Listing edits saved to PostgreSQL.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Edit failed."); }
    finally { setBusy(""); }
  }

  async function sendResponse(event: FormEvent) {
    event.preventDefault();
    if (!selectedInquiry) return;
    setBusy("response");
    try {
      await dealerAction({ action: "respond", inquiryId: selectedInquiry.id, message: response });
      setInquiries((current) => current.map((inquiry) => inquiry.id === selectedInquiry.id ? { ...inquiry, status: "Replied", response } : inquiry));
      setSelectedInquiry(null);
      setResponse("");
      setNotice("Response saved. No email, SMS, or WhatsApp message was delivered.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Response failed."); }
    finally { setBusy(""); }
  }

  const stats = [
    { label: "Active vehicles", value: inventory.filter((item) => item.status === "Active").length, note: "Live in inventory", icon: Car, tab: "inventory" },
    { label: "Pending approvals", value: inventory.filter((item) => item.status === "Pending").length, note: "Awaiting moderation", icon: Clock, tab: "inventory" },
    { label: "Sold vehicles", value: inventory.filter((item) => item.status === "Sold").length, note: "Marked as sold", icon: CheckCircle2, tab: "inventory" },
    { label: "New inquiries", value: newInquiries, note: "Ready for your response", icon: MessageSquare, tab: "inquiries" },
  ];

  function inventoryCard(item: InventoryItem) {
    const name = `${item.vehicle.brand} ${item.vehicle.model}`;
    return <article className="dealer-inventory-card" key={item.vehicle.id}><Link href={`/cars/${item.vehicle.id}`} className="dealer-inventory-image"><Image src={item.vehicle.images[0]} alt={name} fill unoptimized={item.vehicle.images[0].startsWith("/api/")} sizes="140px" /></Link><div className="dealer-inventory-info"><div><span className={cn("status-badge", item.status.toLowerCase())}>{item.status}</span><span className="listing-id">#{item.vehicle.id.slice(0, 12)}</span></div><Link href={`/cars/${item.vehicle.id}`}><h3>{name}</h3></Link><strong>{formatPrice(item.price)}</strong><p>{item.vehicle.year} · {formatMileage(item.mileage)}</p><div className="inventory-performance-mini"><span><Eye size={14} /> {item.views.toLocaleString()} views</span><span><MessageSquare size={14} /> {item.inquiries} inquiries</span></div></div><div className="dealer-inventory-actions"><label><span className="sr-only">Availability for {name}</span><select value={item.status} disabled={busy === item.vehicle.id} onChange={(event) => updateAvailability(item, event.target.value)}><option>Active</option><option>Pending</option><option>Sold</option><option>Unavailable</option></select></label><button type="button" className="button button-outline button-small" onClick={() => openEdit(item)}><Edit3 size={15} /> Edit</button><Link href="/sell" className="icon-button" aria-label={`Upload photos for ${name}`}><ImagePlus size={18} /></Link><Link href={`/cars/${item.vehicle.id}`} className="icon-button" aria-label={`View ${name} listing`}><ExternalLink size={18} /></Link></div></article>;
  }

  function inquiryCard(inquiry: Inquiry, compact = false) {
    return <article className={cn("dashboard-inquiry-card", compact && "compact")} key={inquiry.id}><div className="inquiry-card-header"><span className="buyer-avatar">{inquiry.buyer.replace("Demo Buyer ", "")}</span><div><h3>{inquiry.buyer}</h3><p>{inquiry.vehicle} · {inquiry.time}</p></div><span className={cn("status-badge", inquiry.status.toLowerCase())}>{inquiry.status}</span></div><p className="inquiry-message">{inquiry.message}</p>{!compact && <div className="inquiry-card-actions"><span>{inquiry.contact} · stored privately</span><button type="button" className="button button-primary button-small" onClick={() => { setSelectedInquiry(inquiry); setResponse(inquiry.response || `Hello, thank you for your interest in the ${inquiry.vehicle}. `); }}><Send size={15} /> Respond</button></div>}</article>;
  }

  return (
    <DashboardShell role="Dealer" title={`Good morning, ${sellerName}.`} subtitle="Here’s what’s happening with your persisted inventory today." notifications={notifications} tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} actions={<Link href="/sell" className="button button-primary button-small"><Plus size={17} /> Add vehicle</Link>}>
      {notice && <div className="dashboard-notice" role="status"><CheckCircle2 size={18} /><span>{notice}</span><button type="button" onClick={() => setNotice("")}>Dismiss</button></div>}
      {activeTab === "overview" && <>
        <section className="dashboard-stats" aria-label="Dealer summary">{stats.map(({ label, value, note, icon: Icon, tab }) => <button type="button" className="dashboard-stat-card" key={label} onClick={() => { setActiveTab(tab); if (label === "Pending approvals") setStatusFilter("Pending"); }}><span><Icon size={20} /></span><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div><TrendingUp size={16} /></button>)}</section>
        <section className="dash-card dashboard-quick-actions"><div className="dash-section-heading"><div><p className="eyebrow">SHORTCUTS</p><h2>Quick actions</h2></div></div><div><Link href="/sell"><Plus size={20} /><span><strong>Add vehicle</strong><small>Start a guided listing</small></span></Link><button type="button" onClick={() => setActiveTab("inventory")}><Edit3 size={20} /><span><strong>Edit inventory</strong><small>Price and availability</small></span></button><button type="button" onClick={() => setActiveTab("inquiries")}><MessageSquare size={20} /><span><strong>Respond to inquiries</strong><small>{newInquiries} waiting</small></span></button><button type="button" onClick={() => setActiveTab("performance")}><BarChart3 size={20} /><span><strong>View performance</strong><small>Views and engagement</small></span></button></div></section>
        <div className="dashboard-overview-grid"><section className="dash-card"><div className="dash-section-heading"><div><p className="eyebrow">YOUR INVENTORY</p><h2>Recent vehicles</h2></div><button type="button" onClick={() => setActiveTab("inventory")}>View all</button></div><div className="dashboard-mini-list">{inventory.slice(0, 3).map((item) => <div key={item.vehicle.id}><div className="mini-vehicle-image"><Image src={item.vehicle.images[0]} alt="" fill unoptimized={item.vehicle.images[0].startsWith("/api/")} sizes="64px" /></div><div><strong>{item.vehicle.brand} {item.vehicle.model}</strong><span>{formatPrice(item.price)}</span></div><span className={cn("status-badge", item.status.toLowerCase())}>{item.status}</span></div>)}</div></section><section className="dash-card"><div className="dash-section-heading"><div><p className="eyebrow">CONVERSATIONS</p><h2>Latest inquiries</h2></div><button type="button" onClick={() => setActiveTab("inquiries")}>View all</button></div><div className="dashboard-mini-inquiries">{inquiries.slice(0, 2).map((inquiry) => <button type="button" key={inquiry.id} onClick={() => { setSelectedInquiry(inquiry); setResponse(inquiry.response || `Hello, thank you for your interest in the ${inquiry.vehicle}. `); }}><span className="buyer-avatar">{inquiry.buyer.replace("Demo Buyer ", "")}</span><span><strong>{inquiry.buyer}</strong><small>{inquiry.message}</small></span><ExternalLink size={16} /></button>)}</div></section></div>
      </>}
      {activeTab === "inventory" && <section><div className="dashboard-section-title"><div><p className="eyebrow">MANAGE YOUR COLLECTION</p><h2>Inventory</h2><p>Update pricing and availability from any screen.</p></div><Link href="/sell" className="button button-primary button-small"><Plus size={16} /> Add vehicle</Link></div><div className="dashboard-toolbar"><label><Search size={18} /><span className="sr-only">Search inventory</span><input type="search" placeholder="Search your inventory…" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label><span className="sr-only">Filter inventory by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option><option>Active</option><option>Pending</option><option>Sold</option><option>Unavailable</option></select></label></div><div className="dealer-inventory-grid">{filteredInventory.map(inventoryCard)}</div>{filteredInventory.length === 0 && <div className="dashboard-empty"><Car size={28} /><h3>No vehicles found</h3><p>Try another search or status filter.</p></div>}</section>}
      {activeTab === "inquiries" && <section><div className="dashboard-section-title"><div><p className="eyebrow">BUYER CONVERSATIONS</p><h2>Inquiries</h2><p>Respond promptly to build buyer confidence.</p></div><span className="status-badge new">{newInquiries} new</span></div><div className="dashboard-inquiry-list">{inquiries.map((inquiry) => inquiryCard(inquiry))}</div></section>}
      {activeTab === "performance" && <section><div className="dashboard-section-title"><div><p className="eyebrow">LISTING INTELLIGENCE</p><h2>Performance</h2><p>Persisted engagement for your inventory.</p></div></div><div className="dashboard-stats performance-stats"><div className="dashboard-stat-card"><span><Eye size={20} /></span><div><p>Total views</p><strong>{totalViews.toLocaleString()}</strong><small>All-time recorded views</small></div></div><div className="dashboard-stat-card"><span><MessageSquare size={20} /></span><div><p>Inquiries</p><strong>{totalInquiries}</strong><small>Saved buyer inquiries</small></div></div><div className="dashboard-stat-card"><span><TrendingUp size={20} /></span><div><p>Conversion</p><strong>{conversion}%</strong><small>Inquiries per view</small></div></div></div><div className="dashboard-performance-grid"><section className="dash-card"><div className="dash-section-heading"><div><p className="eyebrow">BY VEHICLE</p><h2>Listing views</h2></div><strong>{totalViews.toLocaleString()}</strong></div><div className="performance-chart" role="img" aria-label="Persisted listing views by vehicle">{chart.map((item) => <div key={item.vehicle.id}><span style={{ height: `${item.views / maximumViews * 100}%` }}><i>{item.views}</i></span><small>{item.vehicle.brand}</small></div>)}</div></section><section className="dash-card"><div className="dash-section-heading"><div><p className="eyebrow">TOP LISTINGS</p><h2>Most viewed</h2></div></div><div className="top-listings">{inventory.slice(0, 4).map((item) => <div key={item.vehicle.id}><div><span>{item.vehicle.model}</span><strong>{item.views.toLocaleString()}</strong></div><div className="performance-track"><span style={{ width: `${item.views / maximumViews * 100}%` }} /></div></div>)}</div></section></div></section>}
      <MobileSheet open={Boolean(editItem)} onClose={() => setEditItem(null)} title="Edit vehicle" eyebrow={editItem ? `${editItem.vehicle.brand} ${editItem.vehicle.model}` : "Inventory"} footer={<><button type="button" className="button button-ghost" onClick={() => setEditItem(null)}>Cancel</button><button type="submit" form="dealer-edit-form" className="button button-primary" disabled={busy === "edit"}>{busy === "edit" ? "Saving…" : "Save changes"}</button></>}><form id="dealer-edit-form" className="inquiry-form" onSubmit={saveEdit}><label className="field"><span>Price (ETB)</span><input className="input" type="number" inputMode="numeric" min="1000" required value={editPrice} onChange={(event) => setEditPrice(event.target.value)} /></label><label className="field"><span>Mileage (km)</span><input className="input" type="number" inputMode="numeric" min="0" required value={editMileage} onChange={(event) => setEditMileage(event.target.value)} /></label><p className="filter-privacy-note">Changes are saved to PostgreSQL and are limited to your own listings unless you are an administrator.</p></form></MobileSheet>
      <MobileSheet open={Boolean(selectedInquiry)} onClose={() => setSelectedInquiry(null)} title="Respond to inquiry" eyebrow={selectedInquiry?.vehicle} footer={<><button type="button" className="button button-ghost" onClick={() => setSelectedInquiry(null)}>Cancel</button><button type="submit" form="dealer-response-form" className="button button-primary" disabled={busy === "response"}>{busy === "response" ? "Saving…" : "Save response"}</button></>}><form id="dealer-response-form" className="inquiry-form" onSubmit={sendResponse}><div className="demo-notice">Your response is saved to PostgreSQL. No email, SMS, or WhatsApp message will be delivered.</div><label className="field"><span>Your response</span><textarea className="textarea" rows={6} minLength={2} maxLength={1000} required value={response} onChange={(event) => setResponse(event.target.value)} /></label></form></MobileSheet>
    </DashboardShell>
  );
}
