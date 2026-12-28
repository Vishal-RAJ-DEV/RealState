import { db } from "@/lib/prisma";
import { serverError } from "@/lib/api-errors";

// Count a mounted listing, never a metadata fetch or a prefetched route.
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const result = await db.property.updateMany({
      where: { id },
      data: { views: { increment: 1 } },
    });
    return new Response(null, { status: result.count ? 204 : 404 });
  } catch {
    return serverError("listing.view", "Could not record view.");
  }
}
