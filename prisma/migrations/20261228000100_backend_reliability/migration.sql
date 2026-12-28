BEGIN;
CREATE INDEX "Property_status_listingFor_createdAt_id_idx" ON "Property" ("status", "listingFor", "createdAt" DESC, "id");
CREATE INDEX "Property_status_listingFor_price_id_idx" ON "Property" ("status", "listingFor", "price", "id");
CREATE INDEX "Property_sellerId_createdAt_id_idx" ON "Property" ("sellerId", "createdAt" DESC, "id");
CREATE INDEX "Property_images_idx" ON "Property" USING GIN ("images");
CREATE INDEX "Lead_propertyId_createdAt_idx" ON "Lead" ("propertyId", "createdAt" DESC);
CREATE INDEX "Lead_buyerId_createdAt_id_idx" ON "Lead" ("buyerId", "createdAt" DESC, "id" DESC);
CREATE INDEX "SavedProperty_propertyId_idx" ON "SavedProperty" ("propertyId");
CREATE INDEX "SavedProperty_userId_createdAt_id_idx" ON "SavedProperty" ("userId", "createdAt" DESC, "id" DESC);

CREATE TABLE "PhotoUpload" (
  "publicId" TEXT PRIMARY KEY,
  "cloud" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "url" TEXT,
  "checkAt" TIMESTAMP(3) NOT NULL,
  "deleting" BOOLEAN NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX "PhotoUpload_url_key" ON "PhotoUpload" ("url");
CREATE INDEX "PhotoUpload_cloud_checkAt_idx" ON "PhotoUpload" ("cloud", "checkAt");
COMMIT;
