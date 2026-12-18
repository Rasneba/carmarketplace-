import { NextResponse } from "next/server";
import { requireDemoRole } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { respondToInquiry, updateDealerListing } from "@/lib/repository";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await requireDemoRole("dealer", "admin");
    if (!session) return NextResponse.json({ error: "Dealer authorization required." }, { status: 403, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 8000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const action = String(body.action || "");
    if (action === "respond") {
      const id = String(body.inquiryId || "");
      const message = String(body.message || "").trim();
      if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) return NextResponse.json({ error: "Invalid inquiry." }, { status: 400, headers: noStore });
      if (message.length < 2 || message.length > 1000) return NextResponse.json({ error: "Response must contain 2–1,000 characters." }, { status: 400, headers: noStore });
      const result = await respondToInquiry(session, id, message);
      if (!result) return NextResponse.json({ error: "Inquiry not found or not assigned to this dealer." }, { status: 404, headers: noStore });
      return NextResponse.json({ ok: true, demo: true, delivered: false, persisted: true, ...result }, { headers: noStore });
    }
    const vehicleId = String(body.vehicleId || "");
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(vehicleId)) return NextResponse.json({ error: "Invalid vehicle." }, { status: 400, headers: noStore });
    if (action === "availability") {
      const status = String(body.status || "");
      if (!["Active", "Pending", "Sold", "Unavailable"].includes(status)) return NextResponse.json({ error: "Invalid availability status." }, { status: 400, headers: noStore });
      const result = await updateDealerListing(session, vehicleId, action, { status });
      if (!result) return NextResponse.json({ error: "Listing not found or not assigned to this dealer." }, { status: 404, headers: noStore });
      return NextResponse.json({ ok: true, demo: true, persisted: true, ...result }, { headers: noStore });
    }
    if (action === "edit") {
      const price = Number(body.price);
      const mileage = Number(body.mileage);
      if (!Number.isSafeInteger(price) || price < 1000 || !Number.isSafeInteger(mileage) || mileage < 0) return NextResponse.json({ error: "Invalid price or mileage." }, { status: 400, headers: noStore });
      const result = await updateDealerListing(session, vehicleId, action, { price, mileage });
      if (!result) return NextResponse.json({ error: "Listing not found or not assigned to this dealer." }, { status: 404, headers: noStore });
      return NextResponse.json({ ok: true, demo: true, persisted: true, ...result }, { headers: noStore });
    }
    return NextResponse.json({ error: "Unknown dealer action." }, { status: 400, headers: noStore });
  } catch (error) {
    return apiError(error, "The dealer change could not be saved.");
  }
}
