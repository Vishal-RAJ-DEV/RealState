import { invalidBody, serverError } from "@/lib/api-errors";
import { NextResponse } from "next/server";
import { propertyInclude } from "@/lib/property-writes";
import { mapPropertyToFrontend } from "@/lib/property-mapper";
import { db } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";

export async function GET(request: Request) {
  try {
    const user = await getCurrentDbUser();
    if (!user) {
      return NextResponse.json({ savedIds: [] });
    }

    if (new URL(request.url).searchParams.get("include") === "properties") {
      const rows = await db.savedProperty.findMany({
        where: { userId: user.id },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: { property: { include: propertyInclude } },
      });
      return NextResponse.json({
        savedIds: rows.map(row => row.property.id),
        properties: rows.map(row => mapPropertyToFrontend(row.property)),
      }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const saved = await db.savedProperty.findMany({
      where: { userId: user.id },
      select: { propertyId: true },
    });

    return NextResponse.json({ savedIds: saved.map(s => s.propertyId) });
  } catch {
    return serverError("saves.list", "Failed to load saved properties.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentDbUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to save properties" },
        { status: 401 }
      );
    }

    const propertyId = (await request.json())?.propertyId;
    if (!propertyId || typeof propertyId !== "string") {
      return NextResponse.json(
        { error: "Property ID is required" },
        { status: 400 }
      );
    }

    return await db.$transaction(async tx => {
      // Serialize toggles from the same account, including when no save exists yet.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Property" WHERE id = ${propertyId} FOR KEY SHARE`;
      if (!rows.length) return NextResponse.json({ error: "Property not found" }, { status: 404 });
      const where = { userId: user.id, propertyId };
      const removed = await tx.savedProperty.deleteMany({ where });
      if (removed.count) return NextResponse.json({ saved: false });
      await tx.savedProperty.create({ data: where });
      return NextResponse.json({ saved: true }, { status: 201 });
    });
  } catch (error) {
    if (error instanceof SyntaxError) return invalidBody();
    return serverError("saves.toggle", "Failed to save property.");
  }
}
