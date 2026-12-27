import { propertySearch } from "@/lib/property-search";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { propertySchema } from "@/lib/validations";
import { mapPropertyToFrontend } from "@/lib/property-mapper";

import { flatData, propertyInclude, writeError } from "@/lib/property-writes";

export async function GET(request: Request) {
  try {
    const query = propertySearch(new URL(request.url).searchParams);
    if ("error" in query) return NextResponse.json(query, { status: 400 });
    const { where, orderBy, page, limit } = query;
    const [properties, total] = await db.$transaction([
      db.property.findMany({
        where, orderBy, skip: (page - 1) * limit, take: limit, include: propertyInclude,
      }),
      db.property.count({ where }),
    ], { isolationLevel: "RepeatableRead" });

    return NextResponse.json({
      properties: properties.map(mapPropertyToFrontend),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasMore: page * limit < total,
      },
    });
  } catch (error) {
    console.error("Error fetching properties:", error);
    return NextResponse.json(
      {
        error: "Failed to load properties.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const listing = propertySchema.parse(await request.json());
    const { details, ...common } = listing;
    const subtype = listing.type === "PLOT"
      ? { plotDetails: { create: listing.details } }
      : listing.type === "FLAT"
        ? { flatDetails: { create: flatData(listing.details) } }
        : { pgDetails: { create: listing.details } };

    // A nested write commits the listing and its matching detail row together.
    const property = await db.property.create({
      data: { ...common, sellerId: session.user.id, ...subtype },
      include: propertyInclude,
    });
    return NextResponse.json(mapPropertyToFrontend(property), { status: 201 });
  } catch (error) {
    return writeError(error);
  }
}
