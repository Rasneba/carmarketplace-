import { randomUUID } from "node:crypto";
import { cache } from "react";
import { query, table, transaction, type DbRow, type QueryExecutor } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import type { Vehicle } from "@/lib/vehicles";

const publicListing = "l.status='Active' AND l.moderation_status='Approved' AND s.status='Approved'";
const listingFrom = `FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id`;
const listingSelect = `SELECT l.*,s.name AS seller_name,s.kind AS seller_kind,s.verified AS seller_verified,s.response_time AS seller_response_time,s.member_since AS seller_member_since,
  (SELECT count(*)::int FROM ${table("inquiries")} i WHERE i.listing_id=l.id) AS inquiry_count ${listingFrom}`;

type ListingRow = DbRow & {
  id: string; seller_id: string; brand: string; model: string; year: number; price: number | string; mileage: number;
  location: string; condition: Vehicle["condition"]; type: Vehicle["type"]; transmission: string; fuel: string; drivetrain: string;
  engine: string; color: string; seats: number; description: string; features: unknown; status: string; moderation_status: string;
  moderation_reason: string | null; featured: boolean; views: number | string; created_at: Date | string; updated_at: Date | string;
  seller_name: string; seller_kind: Vehicle["seller"]["kind"]; seller_verified: boolean; seller_response_time: string;
  seller_member_since: string; inquiry_count: number;
};
type PhotoRow = DbRow & { id: string; listing_id: string; position: number; source_url: string | null; has_data: boolean };

export type StoredListing = {
  vehicle: Vehicle;
  sellerId: string;
  status: string;
  moderationStatus: string;
  moderationReason: string | null;
  createdAt: string;
  updatedAt: string;
  inquiryCount: number;
};
export type DealerInventoryItem = { vehicle: Vehicle; status: string; price: number; mileage: number; views: number; inquiries: number };
export type DealerInquiry = { id: string; buyer: string; contact: string; vehicle: string; message: string; time: string; status: string; response: string | null };
export type AdminListingRecord = { vehicle: Vehicle; status: string; availability: string; submitted: string };
export type AdminDealerRecord = { id: string; name: string; area: string; initials: string; status: string; document: string; email: string };
export type AdminUserRecord = { id: string; name: string; email: string; role: string; status: string; joined: string };
export type AdminInquiryRecord = { id: string; vehicle: string; buyer: string; message: string; status: string; contact: string };
export type NewListingInput = {
  brand: string; model: string; year: number; mileage: number; type: Vehicle["type"]; condition: Vehicle["condition"];
  transmission: string; fuel: string; drivetrain: string; engine: string; color: string; seats: number; description: string;
  features: string[]; price: number; location: string; sellerName: string; phone: string; email: string; sellerType: Vehicle["seller"]["kind"];
};
export type NewListingPhoto = { clientId: string; mimeType: string; data: Uint8Array };

export class RepositoryError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}

function iso(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function relativeTime(value: Date | string) {
  const timestamp = new Date(iso(value)).getTime();
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(timestamp).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string") {
    try { return stringArray(JSON.parse(value)); } catch { return []; }
  }
  return [];
}

function mapVehicle(row: ListingRow, photos: PhotoRow[]): Vehicle {
  const images = photos.sort((a, b) => a.position - b.position).map((photo) => photo.source_url || `/api/listings/${row.id}/photos/${photo.id}`);
  return {
    id: row.id, brand: row.brand, model: row.model, year: Number(row.year), price: Number(row.price), mileage: Number(row.mileage),
    location: row.location, condition: row.condition, type: row.type, transmission: row.transmission, fuel: row.fuel,
    drivetrain: row.drivetrain, engine: row.engine, color: row.color, seats: Number(row.seats), description: row.description,
    features: stringArray(row.features), images: images.length ? images : ["/images/vehicle-suv.jpg"],
    seller: {
      name: row.seller_name, kind: row.seller_kind, verified: row.seller_verified, responseTime: row.seller_response_time,
      // Contact fields remain in PostgreSQL and are never serialized into vehicle props.
      memberSince: row.seller_member_since, phone: "", whatsapp: "",
    },
    featured: row.featured, status: row.status, moderationStatus: row.moderation_status, createdAt: iso(row.created_at), views: Number(row.views),
  };
}

async function fetchListings(where = "", params: unknown[] = []): Promise<StoredListing[]> {
  const result = await query<ListingRow>(`${listingSelect} ${where} ORDER BY l.created_at DESC`, params);
  if (!result.rows.length) return [];
  const photoResult = await query<PhotoRow>(
    `SELECT p.id,p.listing_id,p.position,p.source_url,(p.data IS NOT NULL) AS has_data FROM ${table("listing_photos")} p
     JOIN ${table("listings")} l ON l.id=p.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id ${where} ORDER BY p.listing_id,p.position`,
    params,
  );
  const grouped = new Map<string, PhotoRow[]>();
  for (const photo of photoResult.rows) grouped.set(photo.listing_id, [...(grouped.get(photo.listing_id) || []), photo]);
  return result.rows.map((row) => ({
    vehicle: mapVehicle(row, grouped.get(row.id) || []), sellerId: row.seller_id, status: row.status,
    moderationStatus: row.moderation_status, moderationReason: row.moderation_reason, createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at), inquiryCount: Number(row.inquiry_count),
  }));
}

export const getPublicVehicles = cache(async (): Promise<Vehicle[]> => {
  const listings = await fetchListings(`WHERE ${publicListing}`);
  return listings.map((listing) => listing.vehicle);
});

export const getPublicDealerships = cache(async () => {
  const result = await query<DbRow & { id: string; name: string; area: string; initials: string; rating: number | string; listings: number }>(
    `SELECT s.id,s.name,s.area,s.initials,s.rating,count(l.id)::int AS listings FROM ${table("sellers")} s
     LEFT JOIN ${table("listings")} l ON l.seller_id=s.id AND l.status='Active' AND l.moderation_status='Approved'
     WHERE s.status='Approved' AND s.verified=true GROUP BY s.id ORDER BY s.rating DESC,s.name LIMIT 6`,
  );
  return result.rows.map((row) => ({ name: row.name, area: row.area, initials: row.initials, rating: Number(row.rating).toFixed(1), listings: Number(row.listings) }));
});

export async function getVehicleForActor(id: string, actor: Actor | null) {
  const where = actor
    ? `WHERE l.id=$1 AND (${publicListing} OR s.user_id=$2 OR $3='admin')`
    : `WHERE l.id=$1 AND ${publicListing}`;
  const listings = await fetchListings(where, actor ? [id, actor.subject, actor.role] : [id]);
  return listings[0]?.vehicle || null;
}

export async function getAuthorizedPhoto(listingId: string, photoId: string, actor: Actor | null) {
  const visibility = actor ? `(${publicListing} OR s.user_id=$3 OR $4='admin')` : publicListing;
  const params = actor ? [listingId, photoId, actor.subject, actor.role] : [listingId, photoId];
  const result = await query<DbRow & { mime_type: string; data: Uint8Array }>(
    `SELECT p.mime_type,p.data FROM ${table("listing_photos")} p JOIN ${table("listings")} l ON l.id=p.listing_id
     JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$1 AND p.id=$2 AND p.data IS NOT NULL AND ${visibility}`,
    params,
  );
  return result.rows[0] || null;
}

export async function getDealerData(actor: Actor) {
  if (!['dealer', 'admin'].includes(actor.role)) throw new RepositoryError("Dealer authorization required.", 403);
  const where = actor.role === "admin" ? "" : "WHERE s.user_id=$1";
  const params = actor.role === "admin" ? [] : [actor.subject];
  const listings = await fetchListings(where, params);
  const inquiryResult = await query<DbRow & { id: string; buyer_name: string; buyer_contact: string; brand: string; model: string; message: string; status: string; response_text: string | null; created_at: Date | string }>(
    `SELECT i.id,i.buyer_name,i.buyer_contact,i.message,i.status,i.response_text,i.created_at,l.brand,l.model FROM ${table("inquiries")} i
     JOIN ${table("listings")} l ON l.id=i.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id ${where} ORDER BY i.created_at DESC`,
    params,
  );
  return {
    inventory: listings.map<DealerInventoryItem>((listing) => ({ vehicle: listing.vehicle, status: listing.status, price: listing.vehicle.price, mileage: listing.vehicle.mileage, views: listing.vehicle.views, inquiries: listing.inquiryCount })),
    inquiries: inquiryResult.rows.map<DealerInquiry>((row) => ({ id: row.id, buyer: row.buyer_name, contact: row.buyer_contact, vehicle: `${row.brand} ${row.model}`, message: row.message, time: relativeTime(row.created_at), status: row.status, response: row.response_text })),
    sellerName: actor.role === "admin" ? "Marketplace inventory" : listings[0]?.vehicle.seller.name || "Your dealership",
  };
}

export async function getAdminData(actor: Actor) {
  if (actor.role !== "admin") throw new RepositoryError("Administrator authorization required.", 403);
  const listings = await fetchListings();
  const sellers = await query<DbRow & { id: string; name: string; area: string; initials: string; status: string; email: string }>(`SELECT id,name,area,initials,status,email FROM ${table("sellers")} ORDER BY created_at`);
  const users = await query<DbRow & { id: string; name: string; email: string; role: string; status: string; created_at: Date | string }>(`SELECT id,name,email,role,status,created_at FROM ${table("users")} ORDER BY created_at`);
  const inquiries = await query<DbRow & { id: string; buyer_name: string; buyer_contact: string; brand: string; model: string; message: string; status: string }>(`SELECT i.id,i.buyer_name,i.buyer_contact,i.message,i.status,l.brand,l.model FROM ${table("inquiries")} i JOIN ${table("listings")} l ON l.id=i.listing_id ORDER BY i.created_at DESC`);
  return {
    listings: listings.map<AdminListingRecord>((listing) => ({ vehicle: listing.vehicle, status: listing.moderationStatus, availability: listing.status, submitted: relativeTime(listing.createdAt) })),
    dealers: sellers.rows.map<AdminDealerRecord>((row) => ({ id: row.id, name: row.name, area: row.area, initials: row.initials, status: row.status, document: "Database profile · illustrative documents", email: row.email })),
    users: users.rows.map<AdminUserRecord>((row) => ({ id: row.id, name: row.name, email: row.email, role: row.role[0].toUpperCase() + row.role.slice(1), status: row.status, joined: new Date(iso(row.created_at)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) })),
    inquiries: inquiries.rows.map<AdminInquiryRecord>((row) => ({ id: row.id, vehicle: `${row.brand} ${row.model}`, buyer: row.buyer_name, message: row.message, status: row.status === "New" ? "Open" : row.status, contact: row.buyer_contact })),
  };
}

export async function getAccountData(actor: Actor) {
  const favorites = await query<DbRow & { count: number }>(`SELECT count(*)::int AS count FROM ${table("favorites")} f JOIN ${table("listings")} l ON l.id=f.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE f.user_id=$1 AND ${publicListing}`, [actor.subject]);
  const inquiries = await query<DbRow & { count: number }>(`SELECT count(*)::int AS count FROM ${table("inquiries")} WHERE buyer_user_id=$1`, [actor.subject]);
  return { favorites: Number(favorites.rows[0]?.count || 0), inquiries: Number(inquiries.rows[0]?.count || 0) };
}

export async function getFavoriteIds(userId: string) {
  const result = await query<DbRow & { listing_id: string }>(`SELECT f.listing_id FROM ${table("favorites")} f JOIN ${table("listings")} l ON l.id=f.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE f.user_id=$1 AND ${publicListing} ORDER BY f.created_at DESC`, [userId]);
  return result.rows.map((row) => row.listing_id);
}

export async function syncFavorites(userId: string, ids: string[]) {
  const unique = [...new Set(ids.filter((id) => /^[a-zA-Z0-9-]{2,70}$/.test(id)))].slice(0, 100);
  await transaction(async (executor) => {
    for (const id of unique) {
      await executor.query(`INSERT INTO ${table("favorites")} (user_id,listing_id) SELECT $1,l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$2 AND ${publicListing} ON CONFLICT DO NOTHING`, [userId, id]);
    }
  });
  return getFavoriteIds(userId);
}

export async function setFavorite(userId: string, id: string, favorite: boolean) {
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) throw new RepositoryError("Invalid vehicle identifier.");
  if (!favorite) {
    await query(`DELETE FROM ${table("favorites")} WHERE user_id=$1 AND listing_id=$2`, [userId, id]);
    return true;
  }
  const result = await query(`INSERT INTO ${table("favorites")} (user_id,listing_id) SELECT $1,l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$2 AND ${publicListing} ON CONFLICT DO NOTHING RETURNING listing_id`, [userId, id]);
  if (!result.rowCount) {
    const existing = await query(`SELECT 1 AS present FROM ${table("favorites")} WHERE user_id=$1 AND listing_id=$2`, [userId, id]);
    if (!existing.rowCount) throw new RepositoryError("Vehicle not found.", 404);
  }
  return true;
}

export async function clearFavorites(userId: string) {
  await query(`DELETE FROM ${table("favorites")} WHERE user_id=$1`, [userId]);
}

export async function createInquiry(input: { vehicleId: string; name: string; contact: string; message: string }, actor: Actor | null) {
  const vehicle = await query<DbRow & { id: string }>(`SELECT l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$1 AND ${publicListing}`, [input.vehicleId]);
  if (!vehicle.rowCount) throw new RepositoryError("Vehicle not found.", 404);
  const id = randomUUID();
  await query(`INSERT INTO ${table("inquiries")} (id,listing_id,buyer_user_id,buyer_name,buyer_contact,message) VALUES ($1,$2,$3,$4,$5,$6)`, [id, input.vehicleId, actor?.subject || null, input.name, input.contact, input.message]);
  return { id, reference: `NATA-${id.slice(0, 8).toUpperCase()}` };
}

async function ownedListing(executor: QueryExecutor, actor: Actor, id: string) {
  const result = await executor.query<DbRow & { id: string }>(`SELECT l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$1 AND ($2='admin' OR s.user_id=$3) FOR UPDATE OF l`, [id, actor.role, actor.subject]);
  return result.rows[0] || null;
}

export async function createListing(actor: Actor, input: NewListingInput, photos: NewListingPhoto[], coverId: string) {
  if (!["dealer", "admin"].includes(actor.role)) throw new RepositoryError("Dealer authorization required.", 403);
  if (!photos.length || photos.length > 8) throw new RepositoryError("Attach between one and eight photos.");
  if (!photos.some((photo) => photo.clientId === coverId)) throw new RepositoryError("The selected cover photo is missing.");
  const id = randomUUID();
  await transaction(async (executor) => {
    let seller = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("sellers")} WHERE user_id=$1 FOR UPDATE`, [actor.subject]);
    if (!seller.rowCount) {
      const sellerId = randomUUID();
      await executor.query(`INSERT INTO ${table("sellers")} (id,user_id,name,kind,phone,whatsapp,email,initials,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Pending')`, [sellerId, actor.subject, input.sellerName, input.sellerType, input.phone, input.phone.replace(/\D/g, ""), input.email, input.sellerName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()]);
      seller = { rows: [{ id: sellerId }], rowCount: 1 };
    } else {
      await executor.query(`UPDATE ${table("sellers")} SET name=$2,kind=$3,phone=$4,whatsapp=$5,email=$6,updated_at=now() WHERE id=$1`, [seller.rows[0].id, input.sellerName, input.sellerType, input.phone, input.phone.replace(/\D/g, ""), input.email]);
    }
    await executor.query(
      `INSERT INTO ${table("listings")} (id,seller_id,brand,model,year,price,mileage,location,condition,type,transmission,fuel,drivetrain,engine,color,seats,description,features,status,moderation_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,'Pending','Pending')`,
      [id, seller.rows[0].id, input.brand, input.model, input.year, input.price, input.mileage, input.location, input.condition, input.type, input.transmission, input.fuel, input.drivetrain, input.engine, input.color, input.seats, input.description, JSON.stringify(input.features)],
    );
    const ordered = photos.map((photo, index) => ({ photo, index })).sort((a, b) => Number(b.photo.clientId === coverId) - Number(a.photo.clientId === coverId) || a.index - b.index);
    for (const [position, entry] of ordered.entries()) {
      await executor.query(`INSERT INTO ${table("listing_photos")} (id,listing_id,position,mime_type,data) VALUES ($1,$2,$3,$4,$5)`, [randomUUID(), id, position, entry.photo.mimeType, entry.photo.data]);
    }
  });
  return { id, reference: `NATA-${id.slice(0, 8).toUpperCase()}`, photoCount: photos.length };
}

export async function updateDealerListing(actor: Actor, id: string, action: "availability" | "edit", values: { status?: string; price?: number; mileage?: number }) {
  return transaction(async (executor) => {
    if (!await ownedListing(executor, actor, id)) return null;
    if (action === "availability") {
      await executor.query(`UPDATE ${table("listings")} SET status=$2,updated_at=now() WHERE id=$1`, [id, values.status]);
      return { status: values.status };
    }
    await executor.query(`UPDATE ${table("listings")} SET price=$2,mileage=$3,updated_at=now() WHERE id=$1`, [id, values.price, values.mileage]);
    return { price: values.price, mileage: values.mileage };
  });
}

export async function respondToInquiry(actor: Actor, id: string, message: string) {
  return transaction(async (executor) => {
    const owned = await executor.query<DbRow & { id: string }>(`SELECT i.id FROM ${table("inquiries")} i JOIN ${table("listings")} l ON l.id=i.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE i.id=$1 AND ($2='admin' OR s.user_id=$3) FOR UPDATE OF i`, [id, actor.role, actor.subject]);
    if (!owned.rowCount) return null;
    await executor.query(`UPDATE ${table("inquiries")} SET response_text=$2,status='Replied',updated_at=now() WHERE id=$1`, [id, message]);
    return { id, status: "Replied" };
  });
}

export async function moderate(actor: Actor, entity: string, id: string, action: string, reason: string) {
  if (actor.role !== "admin") throw new RepositoryError("Administrator authorization required.", 403);
  return transaction(async (executor) => {
    let status = "";
    if (entity === "listing") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("listings")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      status = action === "approve" ? "Approved" : "Rejected";
      await executor.query(`UPDATE ${table("listings")} SET moderation_status=$2,moderation_reason=$3,status=CASE WHEN $4='approve' AND status='Pending' THEN 'Active' WHEN $4='reject' THEN 'Unavailable' ELSE status END,updated_at=now() WHERE id=$1`, [id, status, reason || null, action]);
    } else if (entity === "dealer") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("sellers")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      status = action === "approve" ? "Approved" : "Rejected";
      await executor.query(`UPDATE ${table("sellers")} SET status=$2,verified=$3,moderation_reason=$4,updated_at=now() WHERE id=$1`, [id, status, action === "approve", reason || null]);
    } else if (entity === "user") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("users")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      if (id === actor.subject && action === "suspend") throw new RepositoryError("You cannot suspend your own administrator account.");
      status = action === "suspend" ? "Suspended" : "Active";
      await executor.query(`UPDATE ${table("users")} SET status=$2,updated_at=now() WHERE id=$1`, [id, status]);
    } else if (entity === "inquiry") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("inquiries")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      status = action === "flag" ? "Flagged" : "Resolved";
      await executor.query(`UPDATE ${table("inquiries")} SET status=$2,updated_at=now() WHERE id=$1`, [id, status]);
    } else throw new RepositoryError("Invalid moderation entity.");
    await executor.query(`INSERT INTO ${table("moderation_log")} (entity,record_id,action,reason,moderator_id) VALUES ($1,$2,$3,$4,$5)`, [entity, id, action, reason || null, actor.subject]);
    return { entity, id, action, status };
  });
}
