import type { Prisma } from "@prisma/client";
import { z } from "zod";

const text = z.string().trim().min(1).max(200).optional();
const positive = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int32().positive());
const price = z.string().regex(/^\d+(\.\d{1,2})?$/).transform(Number)
  .pipe(z.number().max(Number.MAX_SAFE_INTEGER)).optional();

const querySchema = z.strictObject({
  city: text, locality: text, search: text,
  type: z.enum(["FLAT", "PLOT", "PG_ROOM"]).optional(),
  listingFor: z.enum(["SALE", "RENT"]).optional(),
  status: z.enum(["ACTIVE", "SOLD", "RENTED"]).default("ACTIVE"),
  furnished: z.enum(["UNFURNISHED", "SEMI", "FULLY"]).optional(),
  bhk: positive.optional(),
  plotType: z.enum(["RESIDENTIAL", "COMMERCIAL", "AGRICULTURAL", "INDUSTRIAL", "UNSPECIFIED"]).optional(),
  sharingType: z.enum(["SINGLE", "DOUBLE", "TRIPLE", "FOUR", "FIVE_PLUS"]).optional(),
  genderPreference: z.enum(["MALE", "FEMALE", "ANY"]).optional(),
  minPrice: price, maxPrice: price,
  page: positive.default(1),
  limit: positive.transform(n => Math.min(n, 48)).default(12),
  sort: z.enum(["newest", "oldest", "price_asc", "price_desc"]).default("newest"),
}).refine(q => q.minPrice == null || q.maxPrice == null || q.minPrice <= q.maxPrice,
  "Minimum price cannot exceed maximum price")
  .refine(q => (q.page - 1) * q.limit <= 2147483647, "Page number is too large");

export function propertySearch(params: URLSearchParams) {
  const values = Object.fromEntries(params);
  if (Object.keys(values).length !== params.size) return { error: "Duplicate search parameter" } as const;
  const parsed = querySchema.safeParse(values);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.path.length ? `Invalid value for ${String(issue.path[0])}` : issue.message } as const;
  }
  const q = parsed.data;
  // PostgreSQL treats % and _ as wildcards, even for a contains filter.
  const contains = (value: string) => ({
    contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const,
  });
  const where: Prisma.PropertyWhereInput = {
    status: q.status, type: q.type, listingFor: q.listingFor,
    price: { gte: q.minPrice, lte: q.maxPrice },
  };
  if (q.city) where.city = contains(q.city);
  if (q.locality) where.locality = contains(q.locality);
  if (q.bhk || q.furnished) where.flatDetails = { bedrooms: q.bhk, furnished: q.furnished };
  if (q.plotType) where.plotDetails = { plotType: q.plotType };
  if (q.sharingType || q.genderPreference) {
    where.pgDetails = { sharingType: q.sharingType, genderPreference: q.genderPreference };
  }
  if (q.search) {
    const match = contains(q.search);
    where.OR = [{ title: match }, { city: match }, { locality: match }, { description: match }];
  }
  const orders: Record<typeof q.sort, Prisma.PropertyOrderByWithRelationInput> = {
    newest: { createdAt: "desc" }, oldest: { createdAt: "asc" },
    price_asc: { price: "asc" }, price_desc: { price: "desc" },
  };
  // A unique tie-breaker keeps equally priced listings on consistent pages.
  const orderBy: Prisma.PropertyOrderByWithRelationInput[] = [orders[q.sort], { id: "asc" }];
  return { where, orderBy, page: q.page, limit: q.limit };
}
