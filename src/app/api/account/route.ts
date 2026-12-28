import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, passwordSchema } from "@/lib/account";
import { changePassword, redeem, sendLink } from "@/lib/account-actions";
import { findAccount } from "@/lib/account-store";
import { invalidBody, unauthorized } from "@/lib/api-errors";
import { getCurrentDbUser } from "@/lib/current-user";
import { allow } from "@/lib/limits";
import { mailOrigin } from "@/lib/mail";
import { db } from "@/lib/prisma";

const token = z.string().regex(/^[a-f0-9]{64}$/, "Invalid link");
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("forgot"), email: emailSchema }),
  z.strictObject({ action: z.literal("resend") }),
  z.strictObject({ action: z.literal("verify"), token }),
  z.strictObject({ action: z.literal("reset"), token, password: passwordSchema }),
  z.strictObject({ action: z.literal("change"), current: z.string().min(1), password: passwordSchema }),
]);

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const success = (message: string) => NextResponse.json({ message });
const wait = () => fail("Too many requests. Try again in 15 minutes.", 429);
const unavailable = () => fail("Email delivery is unavailable. Please try again later.", 503);

export async function POST(request: Request) {
  try {
    const parsed = input.safeParse(await request.json());
    if (!parsed.success) return fail(parsed.error.issues[0].message);
    const data = parsed.data;
    if (data.action === "forgot") {
      if (!mailOrigin()) return unavailable();
      if (!await allow("forgot", data.email, 3)) return wait();
      const account = await findAccount(data.email);
      if (account) {
        const user = await db.user.findUnique({
          where: { id: account.id }, select: { id: true, email: true, password: true },
        });
        if (user?.password) await sendLink(user, "reset");
      }
      return success("If you have a password account, check your email for a reset link. Google users can sign in with Google.");
    }
    if (data.action === "verify" || data.action === "reset") {
      const reset = data.action === "reset";
      if (!await redeem(data.token, reset ? data.password : undefined)) {
        return fail("This link is invalid, expired or already used. Request a new one.");
      }
      return success(reset ? "Password reset. Sign in with your new password." : "Email verified. You can return to your dashboard.");
    }
    const user = await getCurrentDbUser();
    if (!user) return unauthorized();
    if (data.action === "resend") {
      if (user.verified) return success("Email already verified.");
      if (!mailOrigin()) return unavailable();
      if (!await allow("verify", user.id, 3)) return wait();
      return await sendLink(user, "verify") ? success("Check your email for a verification link.") : unavailable();
    }
    if (!await allow("change", user.id, 5)) return wait();
    if (data.current === data.password) return fail("Choose a different password.");
    if (!await changePassword(user.id, data.current, data.password)) return fail("Check your current password.");
    return success("Password changed. Sign in again on all devices.");
  } catch (error) {
    if (error instanceof SyntaxError) return invalidBody();
    return fail("Could not complete the request. Please try again.", 500);
  }
}
