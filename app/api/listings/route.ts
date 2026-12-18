import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_LISTINGS !== "true") {
    return NextResponse.json({ error: "Demo listing submission is disabled on this server." }, { status: 403 });
  }
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 15 * 1024 * 1024) return NextResponse.json({ error: "Upload is too large. Use up to eight compressed photos under 15 MB total." }, { status: 413 });
  let data: FormData;
  try { data = await request.formData(); } catch { return NextResponse.json({ error: "Invalid multipart listing upload." }, { status: 400 }); }
  const required = ["brand", "model", "year", "mileage", "type", "condition", "transmission", "fuel", "drivetrain", "engine", "color", "seats", "description", "price", "location", "sellerName", "phone", "email", "sellerType", "coverId"];
  for (const field of required) {
    if (!String(data.get(field) || "").trim()) return NextResponse.json({ error: `Missing required field: ${field}.` }, { status: 400 });
  }
  const year = Number(data.get("year"));
  const mileage = Number(data.get("mileage"));
  const price = Number(data.get("price"));
  const description = String(data.get("description") || "").trim();
  if (!Number.isInteger(year) || year < 1990 || year > new Date().getFullYear() + 1) return NextResponse.json({ error: "Invalid vehicle year." }, { status: 400 });
  if (!Number.isFinite(mileage) || mileage < 0) return NextResponse.json({ error: "Invalid mileage." }, { status: 400 });
  if (!Number.isFinite(price) || price < 1000) return NextResponse.json({ error: "Invalid price." }, { status: 400 });
  if (description.length < 20 || description.length > 1000) return NextResponse.json({ error: "Description must contain 20–1,000 characters." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(String(data.get("email")))) return NextResponse.json({ error: "Invalid seller email." }, { status: 400 });
  if (String(data.get("phone")).replace(/\D/g, "").length < 7) return NextResponse.json({ error: "Invalid seller phone number." }, { status: 400 });
  if (data.get("contactAuthorized") !== "true") return NextResponse.json({ error: "Contact-sharing authorization is required." }, { status: 403 });
  const photos = data.getAll("photos").filter((value): value is File => typeof File !== "undefined" && value instanceof File);
  if (photos.length < 1 || photos.length > 8) return NextResponse.json({ error: "Attach between one and eight photos." }, { status: 400 });
  for (const photo of photos) {
    if (!["image/webp", "image/jpeg", "image/png"].includes(photo.type)) return NextResponse.json({ error: "Every photo must be WebP, JPEG, or PNG." }, { status: 415 });
    if (photo.size === 0 || photo.size > 2.5 * 1024 * 1024) return NextResponse.json({ error: `${photo.name} exceeds the 2.5 MB compressed-photo limit.` }, { status: 413 });
  }
  // Deliberately no persistence: this endpoint validates demo multipart uploads and discards them.
  return NextResponse.json({ ok: true, demo: true, published: false, retained: false, reference: `ELM-DEMO-${randomUUID().slice(0, 8).toUpperCase()}`, photoCount: photos.length }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
