import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

// Fast guest redirect only. Pages and API handlers also verify the account in PostgreSQL.
export default async function proxy(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    secureCookie: req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https",
  });
  return token?.id ? NextResponse.next() : NextResponse.redirect(new URL("/login", req.nextUrl));
}

export const config = {
  matcher: ["/admin/:path*", "/profile/:path*", "/inquiries/:path*", "/dashboard/:path*", "/post/:path*", "/edit/:path*", "/saved/:path*"],
};
