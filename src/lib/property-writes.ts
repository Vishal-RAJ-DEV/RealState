import { UnavailablePhoto } from "./photos";
import { serverError } from "./api-errors";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import type { FlatDetailsInput } from "./validations";

export const propertyInclude = {
  seller: { select: { id: true, name: true, phone: true, image: true, createdAt: true } },
  _count: { select: { leads: true } },
  plotDetails: true,
  flatDetails: true,
  pgDetails: true,
} satisfies Prisma.PropertyInclude;

export function flatData(details: FlatDetailsInput) {
  return { ...details, roomSize: details.roomSize ?? Prisma.DbNull };
}

export function writeError(error: unknown) {
  if (error instanceof ZodError) {
    const details = Object.fromEntries(error.issues.map(issue =>
      [issue.path.join(".") || "property", issue.message]));
    return NextResponse.json({ error: error.issues[0].message, details }, { status: 400 });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (error instanceof UnavailablePhoto) {
    return NextResponse.json({ error: "Please upload this photo again from your account." }, { status: 403 });
  }
  return serverError("listing.write", "Could not save the listing. Please retry.");
}
