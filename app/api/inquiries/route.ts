import { NextResponse } from "next/server";
import { getDemoSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { createInquiry } from "@/lib/repository";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") || 0) > 16_000) return NextResponse.json({ error: "Inquiry is too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: noStore }); }
    if (body.website) return NextResponse.json({ ok: true, demo: true, persisted: false, delivered: false, reference: "NATA-ACCEPTED" }, { headers: noStore });
    const vehicleId = String(body.vehicleId || "");
    const name = String(body.name || "").trim();
    const contact = String(body.contact || "").trim();
    const message = String(body.message || "").trim();
    if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "Enter a name between 2 and 80 characters." }, { status: 400, headers: noStore });
    if (contact.length < 5 || contact.length > 120) return NextResponse.json({ error: "Enter a valid phone number or email address." }, { status: 400, headers: noStore });
    if (message.length < 10 || message.length > 1200) return NextResponse.json({ error: "Message must be between 10 and 1,200 characters." }, { status: 400, headers: noStore });
    const actor = await getDemoSession();
    const inquiry = await createInquiry({ vehicleId, name, contact, message }, actor);
    return NextResponse.json({ ok: true, demo: true, persisted: true, delivered: false, ...inquiry }, { status: 201, headers: noStore });
  } catch (error) {
    return apiError(error, "The inquiry could not be saved. Please try again.");
  }
}
