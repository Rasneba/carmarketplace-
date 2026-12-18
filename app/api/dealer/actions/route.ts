import { NextResponse } from "next/server";
import { requireDemoRole } from "@/lib/auth";
import { getVehicle } from "@/lib/vehicles";

export async function POST(request: Request) {
  const session = await requireDemoRole("dealer", "admin");
  if (!session) return NextResponse.json({ error: "Dealer authorization required." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 8000) return NextResponse.json({ error: "Request too large." }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const action = String(body.action || "");
  if (action === "respond") {
    const message = String(body.message || "").trim();
    if (!String(body.inquiryId || "").match(/^[a-zA-Z0-9-]{2,60}$/)) return NextResponse.json({ error: "Invalid inquiry." }, { status: 400 });
    if (message.length < 2 || message.length > 1000) return NextResponse.json({ error: "Response must contain 2–1,000 characters." }, { status: 400 });
    return NextResponse.json({ ok: true, demo: true, delivered: false, persisted: false }, { headers: { "Cache-Control": "no-store" } });
  }
  const vehicle = getVehicle(String(body.vehicleId || ""));
  if (!vehicle) return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
  if (action === "availability") {
    const status = String(body.status || "");
    if (!["Active", "Pending", "Sold", "Unavailable"].includes(status)) return NextResponse.json({ error: "Invalid availability status." }, { status: 400 });
    return NextResponse.json({ ok: true, demo: true, persisted: false, status }, { headers: { "Cache-Control": "no-store" } });
  }
  if (action === "edit") {
    const price = Number(body.price);
    const mileage = Number(body.mileage);
    if (!Number.isFinite(price) || price < 1000 || !Number.isFinite(mileage) || mileage < 0) return NextResponse.json({ error: "Invalid price or mileage." }, { status: 400 });
    return NextResponse.json({ ok: true, demo: true, persisted: false, price, mileage }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ error: "Unknown dealer action." }, { status: 400 });
}
