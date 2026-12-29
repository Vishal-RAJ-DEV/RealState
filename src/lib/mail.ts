import { reportError } from "./monitoring";
export function mailOrigin() {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return null;
  try {
    const url = new URL(process.env.NEXTAUTH_URL || process.env.AUTH_URL || "");
    if (url.protocol === "https:" ||
        (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return url.origin;
  } catch { /* Missing or invalid application URL. */ }
  return null;
}

export async function sendEmail(to: string, subject: string, text: string) {
  if (!mailOrigin()) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(6000),
    });
    if (response.ok) return true;
    // Keep recipient addresses, provider payloads, credentials and links out of logs.
    reportError("mail.rejected", response.status);
  } catch {
    reportError("mail.unreachable");
  }
  return false;
}
