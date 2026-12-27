import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { unauthorized } from "@/lib/api-errors";
import { uploadImage } from "@/lib/cloudinary";
import { readPhoto } from "@/lib/read-photo";

export async function POST(request: Request) {
  if (!await getCurrentDbUser()) return unauthorized();
  const photo = await readPhoto(request);
  if ("error" in photo) return NextResponse.json(photo, { status: 400 });
  try {
    const url = await uploadImage(photo.image);
    if (!url) throw new Error();
    return NextResponse.json({ url });
  } catch {
    return NextResponse.json({ error: "Image hosting unavailable. Try again." }, { status: 502 });
  }
}
