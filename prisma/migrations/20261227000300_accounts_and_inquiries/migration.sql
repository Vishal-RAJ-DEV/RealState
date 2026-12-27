BEGIN;
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'CLOSED');
ALTER TABLE "Lead" ADD COLUMN "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
                   ADD COLUMN "readAt" TIMESTAMP(3);
CREATE TABLE "AuthLimit" (
  "key" TEXT PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "expires" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AuthLimit_expires_idx" ON "AuthLimit"("expires");
CREATE INDEX "VerificationToken_expires_idx" ON "VerificationToken"("expires");
COMMIT;
