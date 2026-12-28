import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./prisma";
import { mailOrigin, sendEmail } from "./mail";

type Purpose = "verify" | "reset";
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const minutes = { verify: 1440, reset: 30 };

export async function sendLink(user: { id: string; email: string }, purpose: Purpose) {
  const origin = mailOrigin();
  if (!origin) return false;
  const secret = randomBytes(32).toString("hex");
  const token = digest(secret);
  const identifier = purpose + ":" + user.id;
  const expires = new Date(Date.now() + minutes[purpose] * 60000);
  await db.verificationToken.deleteMany({ where: { expires: { lt: new Date() }, identifier: { startsWith: purpose + ":" } } });
  await db.verificationToken.create({ data: { identifier, token, expires } });
  // Keep the secret in the URL fragment so the initial HTTP request does not log it.
  const title = purpose === "verify" ? "Verify your email" : "Reset your password";
  const link = `${origin}/account/${purpose}#${secret}`;
  const sent = await sendEmail(user.email, title + " · PropFinder",
    `${title} using this link within ${purpose === "verify" ? "24 hours" : "30 minutes"}.\n\n${link}\n\nIf you did not request this, ignore this email.`);
  if (!sent) await db.verificationToken.deleteMany({ where: { token } });
  return sent;
}

export async function redeem(secret: string, password?: string) {
  const purpose = password === undefined ? "verify" : "reset";
  const token = digest(secret);
  const record = await db.verificationToken.findUnique({ where: { token } });
  if (!record?.identifier.startsWith(purpose + ":") || record.expires <= new Date()) return false;
  const id = record.identifier.slice(purpose.length + 1);
  const hash = password === undefined ? null : await bcrypt.hash(password, 12);
  return db.$transaction(async tx => {
    // Serialize redemptions across all outstanding links for the same account.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
    const used = await tx.verificationToken.deleteMany({ where: { token, expires: { gt: new Date() } } });
    if (!used.count) return false;
    const updated = await tx.user.updateMany({
      where: { id },
      data: hash ? { password: hash, sessionVersion: { increment: 1 } } : { emailVerified: new Date() },
    });
    await tx.verificationToken.deleteMany({ where: { identifier: record.identifier } });
    return updated.count === 1;
  });
}

export async function changePassword(id: string, current: string, next: string) {
  const user = await db.user.findUnique({ where: { id }, select: { password: true } });
  if (!user?.password || !await bcrypt.compare(current, user.password)) return false;
  const password = await bcrypt.hash(next, 12);
  return db.$transaction(async tx => {
    const updated = await tx.user.updateMany({
      where: { id, password: user.password }, data: { password, sessionVersion: { increment: 1 } },
    });
    if (!updated.count) return false;
    await tx.verificationToken.deleteMany({ where: { identifier: "reset:" + id } });
    return true;
  });
}
