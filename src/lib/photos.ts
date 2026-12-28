import type { Prisma, PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";

export const photoFolder = "propfinder/properties";
export class UnavailablePhoto extends Error {}
const day = 24 * 60 * 60 * 1000;

export async function registerPhoto(client: PrismaClient, ownerId: string, cloud: string,
  upload: (name: string) => Promise<string>) {
  const name = "pf_" + randomUUID();
  const publicId = photoFolder + "/" + name;
  // Reserve the ID before network I/O so even an interrupted upload can expire.
  await client.photoUpload.create({
    data: { publicId, ownerId, cloud, checkAt: new Date(Date.now() + day) },
  });
  const url = await upload(name);
  await client.photoUpload.update({ where: { publicId }, data: { url } });
  return url;
}

// Called inside the listing transaction. A row locked by cleanup cannot be attached.
export async function changePhotos(tx: Prisma.TransactionClient, ownerId: string,
  before: string[], after: string[]) {
  const added = [...new Set(after)].filter(url =>
    !before.includes(url) && !url.startsWith("/") && new URL(url).hostname === "res.cloudinary.com");
  const removed = before.filter(url => !after.includes(url));
  const checkAt = new Date(Date.now() + day);
  if (added.length) {
    const result = await tx.photoUpload.updateMany({
      where: { ownerId, url: { in: added }, deleting: false }, data: { checkAt },
    });
    if (result.count !== added.length) throw new UnavailablePhoto();
  }
  if (removed.length) {
    await tx.photoUpload.updateMany({
      where: { ownerId, url: { in: removed }, deleting: false }, data: { checkAt },
    });
  }
}

export async function cleanPhotos(client: PrismaClient, cloud: string,
  destroy?: (publicId: string) => Promise<void>) {
  const now = new Date();
  const candidates = await client.$queryRaw<{ publicId: string }[]>`
    SELECT "publicId" FROM "PhotoUpload" u
    WHERE cloud = ${cloud} AND "checkAt" <= ${now}
    AND NOT EXISTS (SELECT 1 FROM "Property" p WHERE p.images @> ARRAY[u.url])
    ORDER BY "checkAt", "publicId" LIMIT 50`;
  const report = { candidates: candidates.length, removed: 0, failed: 0 };
  if (!destroy) return report;

  for (const { publicId } of candidates) {
    if (!/^propfinder\/properties\/pf_[0-9a-f-]{36}$/.test(publicId)) {
      report.failed++;
      continue;
    }
    const claimed = await client.$transaction(async tx => {
      const [row] = await tx.$queryRaw<{ url: string | null }[]>`
        SELECT url FROM "PhotoUpload" WHERE "publicId" = ${publicId}
        AND cloud = ${cloud} AND "checkAt" <= ${now} FOR UPDATE SKIP LOCKED`;
      if (!row) return false;
      // Recheck after locking, in case a listing used this image during the scan.
      if (row.url && await tx.property.findFirst({
        where: { images: { has: row.url } }, select: { id: true },
      })) return false;
      await tx.photoUpload.update({
        where: { publicId }, data: { deleting: true, checkAt: new Date(Date.now() + 3600000) },
      });
      return true;
    });
    if (!claimed) continue;

    // No network calls inside a database transaction. Failed jobs remain retryable.
    try {
      await destroy(publicId);
      await client.photoUpload.deleteMany({ where: { publicId, cloud, deleting: true } });
      report.removed++;
    } catch {
      report.failed++;
    }
  }
  return report;
}
