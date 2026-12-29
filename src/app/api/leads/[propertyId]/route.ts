import { reportError } from "@/lib/monitoring";
import { invalidBody, rateLimited, serverError } from "@/lib/api-errors";
import { mailOrigin, sendEmail } from "@/lib/mail";
import { allow } from "@/lib/limits";
import { ZodError } from "zod";
import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { db } from "@/lib/prisma";
import { leadSchema } from "@/lib/validations";

type LeadRouteContext = {
  params: Promise<{ propertyId: string }>;
};

export async function POST(
  request: Request,
  { params }: LeadRouteContext,
) {
  const { propertyId } = await params;
  try {
    const user = await getCurrentDbUser();
    
    // Optional authentication - leads can be submitted without login
    const buyerId = user?.id ?? null;

    const json = await request.json();
    const validated = leadSchema.parse(json);

    const sender = buyerId || validated.email.toLowerCase();
    if (!await allow("inquiry", sender, 12)) return rateLimited();
    if (!buyerId && !await allow("guest-listing", propertyId, 30)) return rateLimited();

    const result = await db.$transaction(async tx => {
      // Lock until the inquiry commits so a status change cannot slip between reads and writes.
      const [property] = await tx.$queryRaw<{
        status: string; id: string; email: string; emailVerified: Date | null;
      }[]>`
        SELECT p.status::text, u.id, u.email, u."emailVerified"
        FROM "Property" p JOIN "User" u ON u.id = p."sellerId"
        WHERE p.id = ${propertyId} FOR SHARE OF p`;
      if (!property) return null;
      if (property.status !== "ACTIVE") return false;
      const lead = await tx.lead.create({
        data: { propertyId, buyerId, ...validated },
        select: { id: true, createdAt: true },
      });
      return { seller: property, lead };
    });
    if (result === null) return NextResponse.json({ error: "Property not found" }, { status: 404 });
    if (!result) return NextResponse.json({ error: "This listing is no longer available" }, { status: 409 });
    const { seller, lead } = result;

    // In-app notifications are persisted with the inquiry. Email is best effort.
    const origin = mailOrigin();
    if (origin && seller.emailVerified) {
      try {
        if (await allow("alert", seller.id, 5)) {
          await sendEmail(seller.email, "New inquiry · PropFinder",
            `A buyer contacted you about a listing. View your inquiries at ${origin}/dashboard#inquiries`);
        }
      } catch {
        reportError("mail.inquiry");
      }
    }

    return NextResponse.json(
      {
        message: "Your inquiry has been sent", 
        lead: {
          id: lead.id,
          createdAt: lead.createdAt,
        }
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof SyntaxError) return invalidBody();
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message, details: error.issues },
        { status: 400 }
      );
    }
    return serverError("inquiry.create", "Failed to create lead.");
  }
}
