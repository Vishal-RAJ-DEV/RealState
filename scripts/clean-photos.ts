import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!cloud || !process.env.DATABASE_URL) throw new Error("Missing configuration");
  const apply = process.argv.includes("--apply");
  if (apply && (!process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET)) {
    throw new Error("Missing credentials");
  }
  const { db } = await import("../src/lib/prisma");
  try {
    const { cleanPhotos } = await import("../src/lib/photos");
    const destroy = apply ? (await import("../src/lib/cloudinary")).destroyImage : undefined;
    const report = await cleanPhotos(db, cloud, destroy);
    console.log(JSON.stringify({ dryRun: !apply, ...report }));
    if (report.failed) process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

main().catch(() => {
  console.error("Photo cleanup failed. Check database and Cloudinary configuration.");
  process.exitCode = 1;
});
