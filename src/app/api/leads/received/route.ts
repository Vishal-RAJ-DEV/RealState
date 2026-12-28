import { z } from "zod";
import { invalidBody, unauthorized } from "@/lib/api-errors";
import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { db } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();

    const leads = await db.lead.findMany({
      where: {
        property: {
          sellerId: user.id,
        },
      },
      include: {
        property: {
          select: {
            id: true,
            title: true,
            city: true,
            price: true,
            images: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Transform leads for frontend consumption
    const transformedLeads = leads.map(lead => ({
      id: lead.id,
      status: lead.status,
      readAt: lead.readAt,
      property: {
        id: lead.property.id,
        title: lead.property.title,
        city: lead.property.city,
        price: lead.property.price,
        image: lead.property.images[0] || null,
      },
      buyer: {
        id: lead.buyerId,
        name: lead.name, // Using the name from lead since buyer might be null
        email: lead.email,
        phone: lead.phone,
      },
      message: lead.message,
      createdAt: lead.createdAt,
    }));

    return NextResponse.json(transformedLeads);
  } catch (error) {
    console.error("Error fetching received leads:", error);
    return NextResponse.json(
      {
        error: "Failed to load received leads.",
      },
      { status: 500 },
    );
  }
}

const update = z.strictObject({
  id: z.string().min(1),
  status: z.enum(["NEW", "CONTACTED", "CLOSED"]).optional(),
  read: z.boolean().optional(),
}).refine(data => data.status !== undefined || data.read !== undefined);

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();
    const input = update.safeParse(await request.json());
    if (!input.success) return NextResponse.json({ error: "Invalid inquiry update" }, { status: 400 });
    const { id, status, read } = input.data;
    const result = await db.lead.updateMany({
      where: { id, property: { sellerId: user.id } },
      data: { status, readAt: read === false ? null : new Date() },
    });
    if (!result.count) return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    return NextResponse.json({ updated: true });
  } catch (error) {
    if (error instanceof SyntaxError) return invalidBody();
    return NextResponse.json({ error: "Could not update inquiry" }, { status: 500 });
  }
}
