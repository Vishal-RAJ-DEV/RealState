import { NextResponse } from "next/server";
import { parsePropertyPatch } from "@/lib/validations";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { mapPropertyToFrontend } from "@/lib/property-mapper";

import { flatData, propertyInclude, writeError } from "@/lib/property-writes";

type PropertyRouteContext = {
  params: {
    id: string;
  };
};

export async function GET(
  request: Request,
  { params }: PropertyRouteContext,
) {
  try {
    const property = await db.property.findUnique({
      where: { id: params.id },
      include: propertyInclude,
    });

    if (!property) {
      return NextResponse.json(
        { error: "Property not found" },
        { status: 404 }
      );
    }

    // The seller editor reads the same record without opening its public page.
    if (new URL(request.url).searchParams.get("preview") !== "1") {
      await db.property.updateMany({
        where: { id: params.id },
        data: { views: { increment: 1 } },
      });
    }

    return NextResponse.json(mapPropertyToFrontend(property));
  } catch (error: any) {
    console.error("Error fetching property:", error);
    return NextResponse.json(
      {
        error: "Failed to load property.",
        details: error.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: PropertyRouteContext,
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const input: unknown = await request.json();
    return await db.$transaction(async (tx) => {
      // Serialize concurrent patches before reading fields used by cross-field rules.
      await tx.$queryRaw`SELECT id FROM "Property" WHERE id = ${params.id} FOR UPDATE`;
      const where = { id: params.id };
      const stored = await tx.property.findUnique({
        where, include: { flatDetails: true, pgDetails: true, plotDetails: true },
      });
      if (!stored) return NextResponse.json({ error: "Property not found" }, { status: 404 });
      if (stored.sellerId !== session.user.id) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }

      const patch = parsePropertyPatch(input, stored);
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
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const property = await db.property.findUnique({
      where: { id: params.id },
    });

    if (!property) {
      return NextResponse.json(
        { error: "Property not found" },
        { status: 404 }
      );
    }

    if (property.sellerId !== session.user.id) {
      return NextResponse.json(
        { error: "Not authorized" },
        { status: 403 }
      );
    }

    await db.property.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ message: "Property deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting property:", error);
    return NextResponse.json(
      {
        error: "Failed to delete property.",
        details: error.message || "Unknown error",
      },
      { status: 500 },
    );
  }
}
