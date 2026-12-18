import { NextResponse } from "next/server";
import { getDemoSession } from "@/lib/auth";
import { getAuthorizedPhoto } from "@/lib/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const { id, photoId } = await params;
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id) || !/^[a-zA-Z0-9-]{2,70}$/.test(photoId)) return new NextResponse("Not found", { status: 404 });
  const actor = await getDemoSession();
  const photo = await getAuthorizedPhoto(id, photoId, actor);
  if (!photo) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(photo.data), {
    headers: {
      "Content-Type": photo.mime_type,
      "Content-Length": String(photo.data.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
