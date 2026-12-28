import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { rateLimited, serverError, unauthorized } from "@/lib/api-errors";
import { uploadImage } from "@/lib/cloudinary";
import { readPhoto } from "@/lib/read-photo";
import { registerPhoto } from "@/lib/photos";
import { db } from "@/lib/prisma";
import { allow } from "@/lib/limits";

export async function POST(request: Request) {
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();
    if (!await allow("photo", user.id, 40)) return rateLimited();
    const photo = await readPhoto(request);
    if ("error" in photo) return NextResponse.json(photo, { status: 400 });
    const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    if (!cloud) return serverError("upload.configuration", "Image hosting unavailable.", 502);
    const url = await registerPhoto(db, user.id, cloud, name => uploadImage(photo.image, name));
    return NextResponse.json({ url });
  } catch {
    return serverError("upload.failed", "Image hosting unavailable. Try again.", 502);
  }
}
