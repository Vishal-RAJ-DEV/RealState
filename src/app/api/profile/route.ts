import { NextResponse } from "next/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { profileSchema } from "@/lib/account";
import { invalidBody, unauthorized } from "@/lib/api-errors";
import { db } from "@/lib/prisma";

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();
    const result = profileSchema.safeParse(await request.json());
    if (!result.success) {
      return NextResponse.json({ error: result.error.issues[0].message }, { status: 400 });
    }
    const profile = await db.user.update({
      where: { id: user.id }, data: result.data, select: { name: true, phone: true },
    });
    return NextResponse.json(profile);
  } catch (error) {
    if (error instanceof SyntaxError) return invalidBody();
    return NextResponse.json({ error: "Could not save profile." }, { status: 500 });
  }
}
