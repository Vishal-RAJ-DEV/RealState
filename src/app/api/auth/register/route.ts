import { reportError } from "@/lib/monitoring";
import { invalidBody, serverError } from "@/lib/api-errors";
import { sendLink } from "@/lib/account-actions";
import { allow } from "@/lib/limits";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = registerSchema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.issues[0].message, details: validated.error.flatten() },
        { status: 400 }
      );
    }

    const { name, email, phone, password } = validated.data;

    if (!await allow("signup", email, 5)) {
      return NextResponse.json({ error: "Please try again in 15 minutes." }, { status: 429 });
    }
    const existingUser = await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } });
    if (existingUser) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await db.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        password: hashedPassword,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
    });

    await sendLink(user, "verify").catch(() => reportError("mail.verification"));
    return NextResponse.json(
      { message: "Account created successfully", user },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof SyntaxError) return invalidBody();
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }
    return serverError("auth.signup", "Something went wrong");
  }
}
