import { readAdminOverview } from "@/lib/admin-overview";
import { serverError } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await readAdminOverview();
    const body = result.status === 200 ? result.data : {
      error: result.status === 401 ? "Authentication required" : "Access denied",
    };
    return Response.json(body, {
      status: result.status,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return serverError("admin.overview", "Could not load the overview.");
  }
}
