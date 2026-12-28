import { invalidBody, serverError, unauthorized } from "@/lib/api-errors";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, passwordSchema } from "@/lib/account";
import { changePassword, finishSetup, redeem, requestSetup, sendLink } from "@/lib/account-actions";
import { findAccount } from "@/lib/account-store";
import { getCurrentDbUser } from "@/lib/current-user";
import { allow } from "@/lib/limits";
import { mailOrigin } from "@/lib/mail";
import { db } from "@/lib/prisma";

const token = z.string().regex(/^[a-f0-9]{64}$/, "Invalid link");
const input = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("forgot"), email: emailSchema }),
  z.strictObject({ action: z.literal("resend") }),
  z.strictObject({ action: z.literal("requestSetup") }),
  z.strictObject({ action: z.literal("setup"), token, password: passwordSchema }),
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
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return fail("Expected a JSON request.", 415);
    }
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
      return success("If you have a password account, check your email for a reset link. If you joined with Google, sign in with Google and open Dashboard → Account security to set a password.");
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
    if (data.action === "requestSetup" || data.action === "setup") {
      if (!user.googleSession || !user.verified) {
        return fail("Sign in again with your verified Google account to set a password.", 403);
      }
      if (user.hasPassword) return fail("You already have a password. Use Change password instead.", 409);
      if (data.action === "requestSetup") {
        if (!mailOrigin()) return unavailable();
        if (!await allow("setup-email", user.id, 3)) return wait();
        const result = await requestSetup(user);
        if (result === "ineligible") return fail("Sign in again with Google before requesting a link.", 403);
        return result === "sent"
          ? success("Check your email. Open the link in this browser within 15 minutes.")
          : unavailable();
      }
      if (!await allow("setup-confirm", user.id, 5)) return wait();
      if (!await finishSetup(user, data.token, data.password)) {
        return fail("This link is invalid, expired, used or belongs to another account. Request a new link from your dashboard.");
      }
      return success("Password set. Sign in again with Google or your email and password.");
    }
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
    return serverError("account.action", "Could not complete the request. Please try again.");
  }
}
