import { NextResponse } from "next/server";

export function invalidBody() {
  return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
}

export function unauthorized() {
  return NextResponse.json({ error: "Authentication required" }, { status: 401 });
}

export function rateLimited() {
  return NextResponse.json({ error: "Too many requests. Please try again in 15 minutes." },
    { status: 429, headers: { "Retry-After": "900" } });
}

// Log a stable event name and correlation ID only. Provider and Prisma errors
// can contain contact details, tokens and database connection information.
export function serverError(event: string, message: string, status: 500 | 502 = 500) {
  const requestId = crypto.randomUUID();
  console.error(JSON.stringify({ level: "error", event, status, requestId }));
  return NextResponse.json({ error: message, requestId }, { status, headers: { "X-Request-Id": requestId } });
}
