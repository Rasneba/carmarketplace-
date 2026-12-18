import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function main() {
  process.env.DATABASE_URL = "pglite://memory";
  process.env.DB_SCHEMA = "elm_integration";
  process.env.AUTH_SECRET = "integration-only-secret-with-sufficient-length";

  const db = await import("@/lib/db");
  const { seedDatabase } = await import("@/lib/seed");
  const repository = await import("@/lib/repository");
  const { RepositoryError } = repository;
  const schema = db.databaseSchema();
  const migration = await readFile(new URL("../db/migrations/001_initial.sql", import.meta.url), "utf8");
  await db.execSql(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
  await db.execSql(migration.replaceAll("__SCHEMA__", `"${schema}"`));
  await seedDatabase();
  await seedDatabase();

  const counts = await db.query<{ table_name: string; records: number }>(`
    SELECT 'users' AS table_name,count(*)::int AS records FROM ${db.table("users")}
    UNION ALL SELECT 'sellers',count(*)::int FROM ${db.table("sellers")}
    UNION ALL SELECT 'listings',count(*)::int FROM ${db.table("listings")}
    UNION ALL SELECT 'photos',count(*)::int FROM ${db.table("listing_photos")}
    UNION ALL SELECT 'inquiries',count(*)::int FROM ${db.table("inquiries")}
  `);
  const initial = Object.fromEntries(counts.rows.map((row) => [row.table_name, Number(row.records)]));
  assert.deepEqual(initial, { users: 7, sellers: 8, listings: 13, photos: 16, inquiries: 5 });
  console.log("✓ migration and non-destructive seed are repeatable", initial);

  const customer = { subject: "demo-customer", role: "customer", demo: true } as const;
  const dealer = { subject: "demo-dealer", role: "dealer", demo: true } as const;
  const otherDealer = { subject: "user-102", role: "dealer", demo: true } as const;
  const admin = { subject: "demo-admin", role: "admin", demo: true } as const;
  const publicId = "mercedes-g63-2023";

  const publicListings = await repository.getPublicVehicles();
  assert.equal(publicListings.length, 9);
  assert.equal(publicListings.every((vehicle) => vehicle.seller.phone === "" && vehicle.seller.whatsapp === ""), true, "public vehicle props must not contain seller contact fields");
  assert.equal(publicListings.some((vehicle) => vehicle.id === "dealer-pending-1"), false);
  assert.equal(await repository.getVehicleForActor("dealer-pending-1", null), null);
  assert.equal((await repository.getVehicleForActor("dealer-pending-1", dealer))?.id, "dealer-pending-1");
  assert.equal(await repository.getVehicleForActor("dealer-pending-1", otherDealer), null);
  console.log("✓ public catalog and authorized pending-listing previews");

  assert.deepEqual(await repository.syncFavorites(customer.subject, [publicId, "dealer-pending-1", "not valid"]), [publicId]);
  assert.deepEqual((await repository.syncFavorites(customer.subject, ["toyota-land-cruiser-2022"])).sort(), [publicId, "toyota-land-cruiser-2022"].sort());
  assert.equal((await repository.getAccountData(customer)).favorites, 2);
  await repository.setFavorite(customer.subject, publicId, false);
  assert.deepEqual(await repository.getFavoriteIds(customer.subject), ["toyota-land-cruiser-2022"]);
  await assert.rejects(() => repository.setFavorite(customer.subject, "dealer-pending-1", true), (error: unknown) => error instanceof RepositoryError && error.status === 404);
  await repository.clearFavorites(customer.subject);
  assert.deepEqual(await repository.getFavoriteIds(customer.subject), []);
  console.log("✓ favorite merge, public-listing constraints, removal, and clear");

  const savedInquiry = await repository.createInquiry({ vehicleId: publicId, name: "Integration Buyer", contact: "buyer@example.com", message: "Please save this integration inquiry." }, customer);
  assert.match(savedInquiry.reference, /^NATA-/);
  const storedInquiry = await db.query<{ buyer_user_id: string; status: string }>(
    `SELECT buyer_user_id,status FROM ${db.table("inquiries")} WHERE id=$1`, [savedInquiry.id],
  );
  assert.equal(storedInquiry.rows[0].buyer_user_id, customer.subject);
  assert.equal(storedInquiry.rows[0].status, "New");
  assert.equal((await repository.getAccountData(customer)).inquiries, 1);
  await assert.rejects(() => repository.createInquiry({ vehicleId: "dealer-pending-1", name: "Integration Buyer", contact: "buyer@example.com", message: "This must not be saved." }, null), (error: unknown) => error instanceof RepositoryError && error.status === 404);
  console.log("✓ persistent account/anonymous inquiry rules");

  assert.equal(await repository.respondToInquiry(otherDealer, "inquiry-1001", "Not authorized"), null);
  const response = await repository.respondToInquiry(dealer, "inquiry-1001", "Saved dealer response");
  assert.equal(response?.status, "Replied");
  const dealerData = await repository.getDealerData(dealer);
  assert.equal(dealerData.inquiries.find((inquiry) => inquiry.id === "inquiry-1001")?.response, "Saved dealer response");
  assert.equal((await repository.getDealerData(otherDealer)).inquiries.some((inquiry) => inquiry.id === "inquiry-1001"), false);
  console.log("✓ dealer inquiry ownership and persisted responses");

  const listingInput = {
    brand: "Toyota", model: "Integration SUV", year: 2026, mileage: 100, type: "SUV" as const, condition: "Used" as const,
    transmission: "Automatic", fuel: "Petrol", drivetrain: "4WD", engine: "2.0L", color: "White", seats: 5,
    description: "A complete integration listing used to verify persistent marketplace workflows.",
    features: ["Integration feature"], price: 5_000_000, location: "Bole, Addis Ababa", sellerName: "Bole Motors",
    phone: "+251911000000", email: "dealer@example.com", sellerType: "Dealership" as const,
  };
  const photo = { clientId: "cover-photo", mimeType: "image/png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]) };
  const dealerListing = await repository.createListing(dealer, listingInput, [photo], photo.clientId);
  assert.equal(dealerListing.photoCount, 1);
  assert.equal(await repository.updateDealerListing(otherDealer, dealerListing.id, "edit", { price: 1, mileage: 1 }), null);
  assert.deepEqual(await repository.updateDealerListing(dealer, dealerListing.id, "edit", { price: 5_500_000, mileage: 125 }), { price: 5_500_000, mileage: 125 });
  assert.deepEqual(await repository.updateDealerListing(dealer, dealerListing.id, "availability", { status: "Sold" }), { status: "Sold" });
  const edited = await db.query<{ price: string; mileage: number; status: string; moderation_status: string }>(
    `SELECT price,mileage,status,moderation_status FROM ${db.table("listings")} WHERE id=$1`, [dealerListing.id],
  );
  assert.equal(Number(edited.rows[0].price), 5_500_000);
  assert.equal(edited.rows[0].mileage, 125);
  assert.equal(edited.rows[0].status, "Sold");
  assert.equal(edited.rows[0].moderation_status, "Pending");
  console.log("✓ listing/photo creation, dealer ownership, edits, and availability");

  const adminInput = { ...listingInput, model: "Moderation SUV", sellerName: "Integration Pending Motors", email: "pending-motors@example.com" };
  const moderatedListing = await repository.createListing(admin, adminInput, [photo], photo.clientId);
  const photoRow = await db.query<{ id: string }>(
    `SELECT id FROM ${db.table("listing_photos")} WHERE listing_id=$1`, [moderatedListing.id],
  );
  const photoId = photoRow.rows[0].id;
  assert.equal(await repository.getVehicleForActor(moderatedListing.id, null), null);
  assert.equal(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, null), null);
  assert.equal(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, customer), null);
  assert.deepEqual(Array.from((await repository.getAuthorizedPhoto(moderatedListing.id, photoId, admin))!.data), Array.from(photo.data));
  await repository.moderate(admin, "listing", moderatedListing.id, "approve", "");
  assert.equal(await repository.getVehicleForActor(moderatedListing.id, null), null, "pending seller must keep an approved listing private");
  const sellerRow = await db.query<{ id: string }>(`SELECT id FROM ${db.table("sellers")} WHERE user_id=$1`, [admin.subject]);
  await repository.moderate(admin, "dealer", sellerRow.rows[0].id, "approve", "");
  assert.equal((await repository.getVehicleForActor(moderatedListing.id, null))?.id, moderatedListing.id);
  assert.deepEqual(Array.from((await repository.getAuthorizedPhoto(moderatedListing.id, photoId, null))!.data), Array.from(photo.data));
  await repository.moderate(admin, "listing", moderatedListing.id, "reject", "Integration rejection");
  assert.equal(await repository.getVehicleForActor(moderatedListing.id, null), null);
  assert.equal(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, null), null);
  assert.ok(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, admin));
  console.log("✓ private photo bytes and listing + seller moderation visibility");

  await repository.moderate(admin, "inquiry", savedInquiry.id, "flag", "Integration safety review");
  const adminData = await repository.getAdminData(admin);
  assert.equal(adminData.inquiries.find((inquiry) => inquiry.id === savedInquiry.id)?.status, "Flagged");
  await repository.moderate(admin, "user", "user-101", "suspend", "Integration suspension");
  assert.equal((await repository.getAdminData(admin)).users.find((user) => user.id === "user-101")?.status, "Suspended");
  await assert.rejects(() => repository.moderate(admin, "user", admin.subject, "suspend", "Invalid self suspension"), RepositoryError);
  await repository.moderate(admin, "user", "user-101", "activate", "");
  const log = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${db.table("moderation_log")}`);
  assert.equal(Number(log.rows[0].count), 6);
  console.log("✓ admin inquiry/user moderation, self-suspension guard, and audit log");

  console.log("Database integration checks passed. No external database was used.");
}

main().catch((error) => {
  console.error("Database integration failed:", error);
  process.exitCode = 1;
}).finally(async () => {
  const { closeDatabase } = await import("@/lib/db");
  await closeDatabase().catch(() => undefined);
});
