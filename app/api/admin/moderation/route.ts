import { NextResponse } from "next/server";
import { requireDemoRole } from "@/lib/auth";

const allowed: Record<string, string[]> = { listing: ["approve", "reject"], dealer: ["approve", "reject"], user: ["suspend", "activate"], inquiry: ["flag", "resolve"] };

export async function POST(request: Request) {
  const session = await requireDemoRole("admin");
  if (!session) return NextResponse.json({ error: "Administrator authorization required." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 5000) return NextResponse.json({ error: "Request too large." }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const entity = String(body.entity || "");
  const action = String(body.action || "");
  const id = String(body.id || "");
  const reason = String(body.reason || "").trim();
  if (!allowed[entity]?.includes(action)) return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) return NextResponse.json({ error: "Invalid record identifier." }, { status: 400 });
  if (["reject", "suspend", "flag"].includes(action) && (reason.length < 5 || reason.length > 500)) return NextResponse.json({ error: "A reason of 5–500 characters is required." }, { status: 400 });
  if (reason.length > 500) return NextResponse.json({ error: "Reason is too long." }, { status: 400 });
  return NextResponse.json({ ok: true, demo: true, persisted: false, entity, action, id, moderatedBy: session.subject }, { headers: { "Cache-Control": "no-store" } });
}
