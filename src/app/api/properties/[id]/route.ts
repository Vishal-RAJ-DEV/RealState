import { serverError, unauthorized } from "@/lib/api-errors";
import { changePhotos } from "@/lib/photos";
import { NextResponse } from "next/server";
import { parsePropertyPatch } from "@/lib/validations";
import { getCurrentDbUser } from "@/lib/current-user";
import { db } from "@/lib/prisma";
import { mapPropertyToFrontend } from "@/lib/property-mapper";

import { flatData, propertyInclude, writeError } from "@/lib/property-writes";

type PropertyRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: Request,
  { params }: PropertyRouteContext,
) {
  const { id } = await params;
  try {
    const property = await db.property.findUnique({
      where: { id },
      include: propertyInclude,
    });

    if (!property) {
      return NextResponse.json(
        { error: "Property not found" },
        { status: 404 }
      );
    }

    // The seller editor reads the same record without opening its public page.
    if (new URL(request.url).searchParams.get("preview") === "1") {
      const user = await getCurrentDbUser();
      if (!user) return unauthorized();
      if (property.sellerId !== user.id) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }
    } else {
      await db.property.updateMany({
        where: { id },
        data: { views: { increment: 1 } },
      });
    }

    return NextResponse.json(mapPropertyToFrontend(property));
  } catch {
    return serverError("listing.read", "Failed to load property.");
  }
}

export async function PATCH(
  request: Request,
  { params }: PropertyRouteContext,
) {
  const { id } = await params;
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();

    const input: unknown = await request.json();
    return await db.$transaction(async (tx) => {
      // Serialize concurrent patches before reading fields used by cross-field rules.
      await tx.$queryRaw`SELECT id FROM "Property" WHERE id = ${id} FOR UPDATE`;
      const where = { id };
      const stored = await tx.property.findUnique({
        where, include: { flatDetails: true, pgDetails: true, plotDetails: true },
      });
      if (!stored) return NextResponse.json({ error: "Property not found" }, { status: 404 });
      if (stored.sellerId !== user.id) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }

      const patch = parsePropertyPatch(input, stored);
      if (patch.common.images) {
        await changePhotos(tx, user.id, stored.images, patch.common.images);
      }
      const subtype = patch.type === "PLOT"
        ? { plotDetails: { update: patch.details } }
        : patch.type === "FLAT"
          ? { flatDetails: { update: flatData(patch.details) } }
          : { pgDetails: { update: patch.details } };
      const property = await tx.property.update({
        where,
        data: { ...patch.common, ...subtype },
        include: propertyInclude,
      });
      return NextResponse.json(mapPropertyToFrontend(property));
    });
  } catch (error) {
    return writeError(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: PropertyRouteContext,
) {
  const { id } = await params;
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();

    return await db.$transaction(async tx => {
      const [row] = await tx.$queryRaw<{ sellerId: string; images: string[] }[]>`
        SELECT "sellerId", images FROM "Property" WHERE id = ${id} FOR UPDATE`;
      if (!row) return NextResponse.json({ error: "Property not found" }, { status: 404 });
      if (row.sellerId !== user.id) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      await changePhotos(tx, user.id, row.images, []);
      await tx.property.delete({ where: { id, sellerId: user.id } });
      return NextResponse.json({ message: "Property deleted" });
    });
  } catch {
    return serverError("listing.delete", "Failed to delete property.");
  }
}
