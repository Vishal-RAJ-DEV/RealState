import { serverError, unauthorized } from "@/lib/api-errors";
import { propertyInclude } from "@/lib/property-writes";
import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { db } from "@/lib/prisma";
import { mapPropertyToFrontend } from "@/lib/property-mapper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();

    const properties = await db.property.findMany({
      where: { sellerId: user.id },
      include: propertyInclude,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });

    const stats = {
      total: properties.length,
      active: properties.filter(p => p.status === "ACTIVE").length,
      sold: properties.filter(p => p.status === "SOLD").length,
      rented: properties.filter(p => p.status === "RENTED").length,
      totalLeads: properties.reduce((sum, p) => sum + p._count.leads, 0),
      totalViews: properties.reduce((sum, p) => sum + p.views, 0),
    };

    return NextResponse.json({
      properties: properties.map(mapPropertyToFrontend),
      stats,
    });
  } catch {
    return serverError("listing.owned", "Failed to load your listings.");
  }
}
