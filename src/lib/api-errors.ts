import { NextResponse } from "next/server";

export function invalidBody() {
  return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
}

export function unauthorized() {
  return NextResponse.json({ error: "Authentication required" }, { status: 401 });
}
