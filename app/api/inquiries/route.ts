import { NextResponse } from "next/server";
import { getVehicle } from "@/lib/vehicles";

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 16_000) return NextResponse.json({ error: "Inquiry is too large." }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (body.website) return NextResponse.json({ ok: true, demo: true, reference: "ELM-DEMO-ACCEPTED" });
  const vehicle = getVehicle(String(body.vehicleId || ""));
  const name = String(body.name || "").trim();
  const contact = String(body.contact || "").trim();
  const message = String(body.message || "").trim();
  if (!vehicle) return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });
  if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "Enter a name between 2 and 80 characters." }, { status: 400 });
  if (contact.length < 5 || contact.length > 120) return NextResponse.json({ error: "Enter a valid phone number or email address." }, { status: 400 });
  if (message.length < 10 || message.length > 1200) return NextResponse.json({ error: "Message must be between 10 and 1,200 characters." }, { status: 400 });
  const reference = `ELM-DEMO-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  return NextResponse.json({ ok: true, demo: true, delivered: false, reference }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
