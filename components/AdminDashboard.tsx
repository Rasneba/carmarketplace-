"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, Car, CheckCircle2, Clock, FileText, LayoutDashboard, MessageSquare, Search, ShieldCheck, Users, XCircle } from "lucide-react";
import { DashboardShell, type DashboardTab } from "./DashboardShell";
import { MobileSheet } from "./MobileSheet";
import { dealerships, formatPrice, vehicles, type Vehicle } from "@/lib/vehicles";
import { cn } from "@/lib/utils";

const tabs: DashboardTab[] = [{ id: "overview", label: "Overview", icon: LayoutDashboard }, { id: "listings", label: "Listings", icon: Car }, { id: "dealers", label: "Dealers", icon: ShieldCheck }, { id: "users", label: "Users", icon: Users }, { id: "inquiries", label: "Inquiries", icon: MessageSquare }];
type ListingRecord = { vehicle: Vehicle; status: string; submitted: string };
type DealerRecord = { id: string; name: string; area: string; initials: string; status: string; document: string };
type UserRecord = { id: string; name: string; email: string; role: string; status: string; joined: string };
type InquiryRecord = { id: string; vehicle: string; buyer: string; message: string; status: string };
const initialListings: ListingRecord[] = vehicles.slice(0, 4).map((vehicle, index) => ({ vehicle, status: index === 3 ? "Approved" : "Pending", submitted: `${index + 1} hours ago` }));
const initialDealers: DealerRecord[] = dealerships.map((dealer, index) => ({ id: `dealer-${index + 1}`, name: dealer.name, area: dealer.area, initials: dealer.initials, status: index === 2 ? "Approved" : "Pending", document: index === 0 ? "Trade license · ID" : "Trade license · Tax ID" }));
const initialUsers: UserRecord[] = [
  { id: "user-101", name: "Demo Customer A", email: "customer.a@example.com", role: "Customer", status: "Active", joined: "12 Dec 2026" },
  { id: "user-102", name: "Demo Dealer B", email: "dealer.b@example.com", role: "Dealer", status: "Active", joined: "10 Dec 2026" },
  { id: "user-103", name: "Demo Customer C", email: "customer.c@example.com", role: "Customer", status: "Suspended", joined: "08 Dec 2026" },
  { id: "user-104", name: "Demo Dealer D", email: "dealer.d@example.com", role: "Dealer", status: "Active", joined: "02 Dec 2026" },
];
const initialInquiries: InquiryRecord[] = [
  { id: "inquiry-201", vehicle: "Mercedes-Benz G 63 AMG", buyer: "Demo Buyer A", message: "Is the vehicle available for inspection this weekend?", status: "Open" },
  { id: "inquiry-202", vehicle: "Toyota Land Cruiser V8", buyer: "Demo Buyer B", message: "Please share the complete service history.", status: "Open" },
  { id: "inquiry-203", vehicle: "BMW M4 Competition", buyer: "Demo Buyer C", message: "Thank you for the detailed response.", status: "Resolved" },
];

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [listings, setListings] = useState(initialListings);
  const [dealers, setDealers] = useState(initialDealers);
  const [users, setUsers] = useState(initialUsers);
  const [inquiries, setInquiries] = useState(initialInquiries);
  const [listingFilter, setListingFilter] = useState("Pending");
  const [userQuery, setUserQuery] = useState("");
  const [selectedListing, setSelectedListing] = useState<ListingRecord | null>(null);
  const [selectedDealer, setSelectedDealer] = useState<DealerRecord | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryRecord | null>(null);
  const [documentType, setDocumentType] = useState("registration");
  const [reason, setReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(""), 5000); return () => window.clearTimeout(timer); }, [notice]);
  const filteredListings = listings.filter((listing) => listingFilter === "All" || listing.status === listingFilter);
  const filteredUsers = useMemo(() => users.filter((user) => `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(userQuery.toLowerCase())), [users, userQuery]);
  const pendingListings = listings.filter((listing) => listing.status === "Pending").length;
  const pendingDealers = dealers.filter((dealer) => dealer.status === "Pending").length;
  const openInquiries = inquiries.filter((inquiry) => inquiry.status === "Open").length;

  async function moderate(entity: string, id: string, action: string, moderationReason = "") {
    const response = await fetch("/api/admin/moderation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entity, id, action, reason: moderationReason }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Moderation could not be validated.");
    return data;
  }

  function openReview<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setReason("");
    setReviewError("");
    setDocumentType("registration");
  }

  async function listingDecision(action: "approve" | "reject") {
    if (!selectedListing) return;
    if (action === "reject" && reason.trim().length < 5) { setReviewError("Add a rejection reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("listing", selectedListing.vehicle.id, action, reason);
      setListings((current) => current.map((listing) => listing.vehicle.id === selectedListing.vehicle.id ? { ...listing, status: action === "approve" ? "Approved" : "Rejected" } : listing));
      setSelectedListing(null);
      setNotice(`Listing ${action === "approve" ? "approved" : "rejected"} in this demo. No decision was persisted.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "Moderation failed."); }
    finally { setBusy(""); }
  }

  async function dealerDecision(action: "approve" | "reject") {
    if (!selectedDealer) return;
    if (action === "reject" && reason.trim().length < 5) { setReviewError("Add a rejection reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("dealer", selectedDealer.id, action, reason);
      setDealers((current) => current.map((dealer) => dealer.id === selectedDealer.id ? { ...dealer, status: action === "approve" ? "Approved" : "Rejected" } : dealer));
      setSelectedDealer(null);
      setNotice(`Dealer ${action === "approve" ? "verified" : "rejected"} in this demo. No decision was persisted.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "Verification failed."); }
    finally { setBusy(""); }
  }

  async function userDecision(action: "activate" | "suspend") {
    if (!selectedUser) return;
    if (action === "suspend" && reason.trim().length < 5) { setReviewError("Add a suspension reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("user", selectedUser.id, action, reason);
      setUsers((current) => current.map((user) => user.id === selectedUser.id ? { ...user, status: action === "activate" ? "Active" : "Suspended" } : user));
      setSelectedUser(null);
      setNotice(`User ${action === "activate" ? "activated" : "suspended"} in this demo. No change was persisted.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "User action failed."); }
    finally { setBusy(""); }
  }

  async function inquiryDecision(action: "flag" | "resolve") {
    if (!selectedInquiry) return;
    if (action === "flag" && reason.trim().length < 5) { setReviewError("Add a flag reason of at least 5 characters."); return; }
    setBusy(action);
    try {
      await moderate("inquiry", selectedInquiry.id, action, reason);
      setInquiries((current) => current.map((inquiry) => inquiry.id === selectedInquiry.id ? { ...inquiry, status: action === "flag" ? "Flagged" : "Resolved" } : inquiry));
      setSelectedInquiry(null);
      setNotice(`Inquiry ${action === "flag" ? "flagged" : "resolved"} in this demo. No change was persisted.`);
    } catch (error) { setReviewError(error instanceof Error ? error.message : "Inquiry action failed."); }
    finally { setBusy(""); }
  }

  const stats = [
    { label: "Total users", value: "1,248", note: "Illustrative community", icon: Users, tab: "users" },
    { label: "Pending listings", value: pendingListings, note: "Ready for review", icon: Clock, tab: "listings" },
    { label: "Dealer verification", value: pendingDealers, note: "In the queue", icon: ShieldCheck, tab: "dealers" },
    { label: "Open inquiries", value: openInquiries, note: "Requiring monitoring", icon: MessageSquare, tab: "inquiries" },
  ];

  function listingCard(listing: ListingRecord) {
    const name = `${listing.vehicle.brand} ${listing.vehicle.model}`;
    return <article className="admin-listing-card" key={listing.vehicle.id}><div className="admin-listing-image"><Image src={listing.vehicle.images[0]} alt={name} fill sizes="(max-width: 768px) 100vw, 320px" /><span className={cn("status-badge", listing.status.toLowerCase())}>{listing.status}</span></div><div className="admin-listing-info"><p className="eyebrow">SUBMITTED {listing.submitted.toUpperCase()}</p><h3>{listing.vehicle.year} {name}</h3><strong>{formatPrice(listing.vehicle.price)}</strong><p>{listing.vehicle.seller.name} · {listing.vehicle.location}</p><div><span><FileText size={15} /> 2 demo documents</span><span>{listing.vehicle.images.length} photos</span></div><button type="button" className="button button-primary button-small" onClick={() => openReview(setSelectedListing, listing)}><ShieldCheck size={16} /> Review listing</button></div></article>;
  }

  function dealerCard(dealer: DealerRecord) {
    return <article className="admin-dealer-card" key={dealer.id}><div className="admin-dealer-header"><span className="dealer-avatar">{dealer.initials}</span><div><h3>{dealer.name}</h3><p>{dealer.area}</p></div><span className={cn("status-badge", dealer.status.toLowerCase())}>{dealer.status}</span></div><div className="admin-document-row"><FileText size={18} /><span><strong>{dealer.document}</strong><small>Demo documents · not real credentials</small></span></div><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedDealer, dealer)}>Review verification</button></article>;
  }

  return (
    <DashboardShell role="Admin" title="Marketplace oversight." subtitle="Review, verify, and moderate from any screen." tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} actions={<span className="admin-secure-badge"><ShieldCheck size={16} /> Admin verified</span>}>
      {notice && <div className="dashboard-notice" role="status"><CheckCircle2 size={18} /><span>{notice}</span><button type="button" onClick={() => setNotice("")}>Dismiss</button></div>}
      {activeTab === "overview" && <><section className="dashboard-stats" aria-label="Admin summary">{stats.map(({ label, value, note, icon: Icon, tab }) => <button type="button" className="dashboard-stat-card" key={label} onClick={() => setActiveTab(tab)}><span><Icon size={20} /></span><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div><BarChart3 size={16} /></button>)}</section><div className="admin-authorization-note"><ShieldCheck size={22} /><div><strong>Server-enforced administrator access</strong><p>Every moderation route verifies the signed admin role. Demo decisions are validated but never persisted.</p></div></div><section className="dash-card admin-queue-section"><div className="dash-section-heading"><div><p className="eyebrow">MODERATION QUEUE</p><h2>Listings awaiting review</h2></div><button type="button" onClick={() => setActiveTab("listings")}>View queue</button></div><div className="admin-queue-list">{listings.filter((listing) => listing.status === "Pending").slice(0, 2).map((listing) => <div key={listing.vehicle.id}><div className="mini-vehicle-image"><Image src={listing.vehicle.images[0]} alt="" fill sizes="72px" /></div><div><strong>{listing.vehicle.brand} {listing.vehicle.model}</strong><span>{listing.vehicle.seller.name} · {listing.submitted}</span></div><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedListing, listing)}>Review</button></div>)}</div></section><section className="dash-card admin-queue-section"><div className="dash-section-heading"><div><p className="eyebrow">TRUST & SAFETY</p><h2>Dealer verification queue</h2></div><button type="button" onClick={() => setActiveTab("dealers")}>View queue</button></div><div className="admin-queue-list">{dealers.filter((dealer) => dealer.status === "Pending").slice(0, 2).map((dealer) => <div key={dealer.id}><span className="dealer-avatar">{dealer.initials}</span><div><strong>{dealer.name}</strong><span>{dealer.document}</span></div><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedDealer, dealer)}>Review</button></div>)}</div></section></>}
      {activeTab === "listings" && <section><div className="dashboard-section-title"><div><p className="eyebrow">VEHICLE MODERATION</p><h2>Listing approvals</h2><p>Review vehicle information and demo documents before deciding.</p></div><label className="dashboard-filter-select"><span className="sr-only">Filter listings</span><select value={listingFilter} onChange={(event) => setListingFilter(event.target.value)}><option>Pending</option><option>Approved</option><option>Rejected</option><option>All</option></select></label></div><div className="admin-listing-grid">{filteredListings.map(listingCard)}</div>{filteredListings.length === 0 && <div className="dashboard-empty"><CheckCircle2 size={28} /><h3>Queue clear</h3><p>No listings match this status.</p></div>}</section>}
      {activeTab === "dealers" && <section><div className="dashboard-section-title"><div><p className="eyebrow">TRUSTED SELLERS</p><h2>Dealer verification</h2><p>Review business information and illustrative documents.</p></div></div><div className="admin-dealer-grid">{dealers.map(dealerCard)}</div></section>}
      {activeTab === "users" && <section><div className="dashboard-section-title"><div><p className="eyebrow">ACCOUNT MANAGEMENT</p><h2>Users</h2><p>Demo identities only—no real personal data.</p></div></div><div className="dashboard-toolbar"><label><Search size={18} /><span className="sr-only">Search users</span><input type="search" placeholder="Search name, email, or role…" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} /></label></div><div className="admin-user-list">{filteredUsers.map((user) => <article className="admin-user-card" key={user.id}><span className="buyer-avatar">{user.name.replace("Demo ", "").slice(0, 2)}</span><div><h3>{user.name}</h3><p>{user.email}</p><span>{user.role} · Joined {user.joined}</span></div><span className={cn("status-badge", user.status.toLowerCase())}>{user.status}</span><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedUser, user)}>Manage</button></article>)}</div></section>}
      {activeTab === "inquiries" && <section><div className="dashboard-section-title"><div><p className="eyebrow">TRUST & SAFETY</p><h2>Inquiry monitoring</h2><p>Monitor illustrative conversations for marketplace safety.</p></div><span className="status-badge new">{openInquiries} open</span></div><div className="dashboard-inquiry-list">{inquiries.map((inquiry) => <article className="dashboard-inquiry-card" key={inquiry.id}><div className="inquiry-card-header"><span className="buyer-avatar">{inquiry.buyer.replace("Demo Buyer ", "")}</span><div><h3>{inquiry.buyer}</h3><p>{inquiry.vehicle}</p></div><span className={cn("status-badge", inquiry.status.toLowerCase())}>{inquiry.status}</span></div><p className="inquiry-message">{inquiry.message}</p><div className="inquiry-card-actions"><span>{inquiry.id} · Demo content</span><button type="button" className="button button-outline button-small" onClick={() => openReview(setSelectedInquiry, inquiry)}>Moderate</button></div></article>)}</div></section>}

      <MobileSheet open={Boolean(selectedListing)} onClose={() => setSelectedListing(null)} title="Review listing" eyebrow="VEHICLE MODERATION" className="admin-review-sheet" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => listingDecision("reject")}><XCircle size={17} />{busy === "reject" ? "Rejecting…" : "Reject"}</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => listingDecision("approve")}><CheckCircle2 size={17} />{busy === "approve" ? "Approving…" : "Approve"}</button></>}><>{selectedListing && <div className="admin-review-content"><div className="admin-review-vehicle"><Image src={selectedListing.vehicle.images[0]} alt={selectedListing.vehicle.model} fill sizes="700px" /></div><div className="admin-review-title"><div><h3>{selectedListing.vehicle.year} {selectedListing.vehicle.brand} {selectedListing.vehicle.model}</h3><p>{selectedListing.vehicle.location}</p></div><strong>{formatPrice(selectedListing.vehicle.price)}</strong></div><div className="admin-review-seller"><ShieldCheck size={19} /><span><strong>{selectedListing.vehicle.seller.name}</strong><small>{selectedListing.vehicle.seller.kind} · Demo verification</small></span></div><p className="admin-review-description">{selectedListing.vehicle.description}</p><dl className="technical-list">{[["Mileage", `${selectedListing.vehicle.mileage.toLocaleString()} km`], ["Engine", selectedListing.vehicle.engine], ["Transmission", selectedListing.vehicle.transmission], ["Condition", selectedListing.vehicle.condition]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="document-tabs" role="tablist" aria-label="Demo documents"><button type="button" role="tab" aria-selected={documentType === "registration"} className={cn(documentType === "registration" && "active")} onClick={() => setDocumentType("registration")}>Registration</button><button type="button" role="tab" aria-selected={documentType === "identity"} className={cn(documentType === "identity" && "active")} onClick={() => setDocumentType("identity")}>Seller identity</button></div><div className="document-preview"><FileText size={30} /><p className="eyebrow">DEMO DOCUMENT · NO SENSITIVE DATA</p><h3>{documentType === "registration" ? "Vehicle registration certificate" : "Seller identity record"}</h3><dl><div><dt>Document status</dt><dd>Illustrative preview</dd></div><div><dt>Verification</dt><dd>Not a real credential</dd></div><div><dt>Storage</dt><dd>Not uploaded or cached</dd></div></dl></div><p className="filter-privacy-note">Production document review requires authorized secure storage. Never place dealer documents in public caches.</p><label className="field"><span>Moderation note (required to reject)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} placeholder="Add context for the seller or moderation log…" maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
      <MobileSheet open={Boolean(selectedDealer)} onClose={() => setSelectedDealer(null)} title="Verify dealer" eyebrow="DEALER VERIFICATION" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => dealerDecision("reject")}>Reject</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => dealerDecision("approve")}>Approve dealer</button></>}><>{selectedDealer && <div className="admin-review-content"><div className="admin-review-seller"><span className="dealer-avatar">{selectedDealer.initials}</span><span><strong>{selectedDealer.name}</strong><small>{selectedDealer.area}</small></span></div><div className="document-preview"><FileText size={30} /><p className="eyebrow">DEMO DOCUMENTS</p><h3>{selectedDealer.document}</h3><p>Illustrative verification preview only. No real business credentials are included.</p></div><label className="field"><span>Verification note (required to reject)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
      <MobileSheet open={Boolean(selectedUser)} onClose={() => setSelectedUser(null)} title="Manage user" eyebrow="USER ADMINISTRATION" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => userDecision("suspend")}>Suspend</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => userDecision("activate")}>Activate</button></>}><>{selectedUser && <div className="admin-review-content"><dl className="technical-list"><div><dt>Name</dt><dd>{selectedUser.name}</dd></div><div><dt>Email</dt><dd>{selectedUser.email}</dd></div><div><dt>Role</dt><dd>{selectedUser.role}</dd></div><div><dt>Status</dt><dd>{selectedUser.status}</dd></div></dl><label className="field"><span>Action reason (required to suspend)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
      <MobileSheet open={Boolean(selectedInquiry)} onClose={() => setSelectedInquiry(null)} title="Moderate inquiry" eyebrow="INQUIRY MONITORING" footer={<><button type="button" className="button button-reject" disabled={busy !== ""} onClick={() => inquiryDecision("flag")}>Flag</button><button type="button" className="button button-primary" disabled={busy !== ""} onClick={() => inquiryDecision("resolve")}>Resolve</button></>}><>{selectedInquiry && <div className="admin-review-content"><div className="inquiry-message">{selectedInquiry.message}</div><p className="muted">{selectedInquiry.buyer} · {selectedInquiry.vehicle}</p><label className="field"><span>Moderation note (required to flag)</span><textarea className="textarea" value={reason} onChange={(event) => { setReason(event.target.value); setReviewError(""); }} maxLength={500} /></label>{reviewError && <p className="field-error" role="alert">{reviewError}</p>}</div>}</></MobileSheet>
    </DashboardShell>
  );
}
