import { rateLimited, serverError, unauthorized } from "@/lib/api-errors";
import { changePhotos } from "@/lib/photos";
import { allow } from "@/lib/limits";
import { propertySearch } from "@/lib/property-search";
import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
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
  } catch {
    return serverError("listing.search", "Failed to load properties.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();

    const listing = propertySchema.parse(await request.json());
    const { details, ...common } = listing;
    const subtype = listing.type === "PLOT"
      ? { plotDetails: { create: listing.details } }
      : listing.type === "FLAT"
        ? { flatDetails: { create: flatData(listing.details) } }
        : { pgDetails: { create: listing.details } };

    if (!await allow("listing-create", user.id, 30)) return rateLimited();
    const property = await db.$transaction(async tx => {
      await changePhotos(tx, user.id, [], common.images);
      return tx.property.create({
        data: { ...common, sellerId: user.id, ...subtype },
        include: propertyInclude,
      });
    });
    return NextResponse.json(mapPropertyToFrontend(property), { status: 201 });
  } catch (error) {
    return writeError(error);
  }
}
