import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { propertySchema } from "@/lib/validations";
import { mapPropertyToFrontend } from "@/lib/property-mapper";

import { flatData, propertyInclude, writeError } from "@/lib/property-writes";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const city = searchParams.get("city") || undefined;
    const locality = searchParams.get("locality") || undefined;
    const type = searchParams.get("type") as
      | "FLAT" | "PLOT" | "PG_ROOM" || undefined;
    const listingFor = searchParams.get("listingFor") as
      | "SALE" | "RENT" || undefined;
    const minPrice = searchParams.get("minPrice")
      ? parseFloat(searchParams.get("minPrice")!)
      : undefined;
    const maxPrice = searchParams.get("maxPrice")
      ? parseFloat(searchParams.get("maxPrice")!)
      : undefined;
    const furnished = searchParams.get("furnished") as
      | "UNFURNISHED" | "SEMI" | "FULLY" || undefined;
    const status = searchParams.get("status") as
      | "ACTIVE" | "SOLD" | "RENTED" || undefined;
    const bhk = searchParams.get("bhk")
      ? parseInt(searchParams.get("bhk")!)
      : undefined;
    const plotType = searchParams.get("plotType") as
      | "RESIDENTIAL" | "COMMERCIAL" | "AGRICULTURAL" | "INDUSTRIAL" || undefined;
    const sharingType = searchParams.get("sharingType") as
      | "SINGLE" | "DOUBLE" | "TRIPLE" | "FOUR" | "FIVE_PLUS" || undefined;
    const genderPreference = searchParams.get("genderPreference") as
      | "MALE" | "FEMALE" | "ANY" || undefined;
    const sort = searchParams.get("sort") || "newest";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "12"), 48);
    const search = searchParams.get("search") || undefined;

    const where: any = {
      status: status || "ACTIVE",
    };

    if (city) {
      where.city = { contains: city, mode: "insensitive" };
    }
    if (locality) {
      where.locality = { contains: locality, mode: "insensitive" };
    }
    if (type) {
      where.type = type;
    }
    if (listingFor) {
      where.listingFor = listingFor;
    }
    if (furnished) {
      where.flatDetails = { furnished };
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price.gte = minPrice;
      if (maxPrice !== undefined) where.price.lte = maxPrice;
    }
    if (bhk !== undefined && bhk !== null) {
      where.flatDetails = { ...where.flatDetails, bedrooms: bhk };
    }
    if (plotType) {
      where.plotDetails = { plotType };
    }
    if (sharingType) {
      where.pgDetails = { sharingType };
    }
    if (genderPreference) {
      where.pgDetails = { ...where.pgDetails, genderPreference };
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { locality: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    let orderBy: any = { createdAt: "desc" };
    if (sort === "price_asc") orderBy = { price: "asc" };
    if (sort === "price_desc") orderBy = { price: "desc" };
    if (sort === "oldest") orderBy = { createdAt: "asc" };

    const [properties, total] = await Promise.all([
      db.property.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: propertyInclude,
      }),
      db.property.count({ where }),
    ]);

    // Fire and forget view count increment
    db.property.updateMany({
      where: { id: { in: properties.map(p => p.id) } },
      data: { views: { increment: 1 } },
    }).catch(console.error);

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
  } catch (error: any) {
    console.error("Error fetching properties:", error);
    return NextResponse.json(
      {
        error: "Failed to load properties.",
        details: error.message || "Unknown error",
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
