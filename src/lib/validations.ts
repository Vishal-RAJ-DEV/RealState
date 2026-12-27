import { listingStatuses } from "./listing-values";
import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const areaUnit = z.enum(["SQ_FT", "SQ_YARD", "SQ_METER", "ACRE", "HECTARE"]);
const image = z.string().refine((value) => {
  if (/^\/images\/[\w-]+\.(jpg|jpeg|png|webp|avif|gif)$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.port && !url.username && !url.password &&
      ["res.cloudinary.com", "images.unsplash.com"].includes(url.hostname);
  } catch {
    return false;
  }
}, "Choose a valid uploaded image");

const basePropertySchema = z.strictObject({
  title: z.string().trim().min(5, "Title must be at least 5 characters"),
  description: z.string().trim().min(10, "Description must be at least 10 characters"),
  price: z.number().positive("Price must be positive"),
  city: z.string().trim().min(1, "City is required"),
  locality: z.string().trim().min(1, "Locality is required"),
  address: z.string().trim().nullish().transform(value => value === "" ? null : value),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  images: z.array(image).min(1, "Please add at least one photo").max(8),
  amenities: z.array(z.string().trim().min(1)).optional(),
  status: z.literal("ACTIVE").optional(),
});

const plotDetailsSchema = z.strictObject({
  plotType: z.enum(["RESIDENTIAL", "COMMERCIAL", "AGRICULTURAL", "INDUSTRIAL"]),
  area: z.number().positive("Area must be positive"),
  areaUnit,
  length: z.number().positive().nullish(),
  width: z.number().positive().nullish(),
  facing: z.string().nullish(),
  roadWidth: z.number().positive().nullish(),
  nearPlaces: z.array(z.string()).default([]),
  boundaryWall: z.boolean().default(false),
  waterAvailable: z.boolean().default(false),
  electricityAvailable: z.boolean().default(false),
});

const flatFields = z.strictObject({
  bedrooms: z.int32().min(1, "At least 1 bedroom required"),
  bathrooms: z.int32().min(1, "At least 1 bathroom required"),
  carpetArea: z.number().positive().nullish(),
  builtUpArea: z.number().positive().nullish(),
  areaUnit: areaUnit.nullish(),
  floor: z.int32().min(0).nullish(),
  totalFloors: z.int32().min(1).nullish(),
  furnished: z.enum(["UNFURNISHED", "SEMI", "FULLY"]).nullish(),
  facing: z.string().nullish(),
  age: z.int32().min(0).nullish(),
  balconies: z.int32().min(0).nullish(),
  parking: z.boolean().default(false),
  roomSize: z.json().nullish(),
});

const pgFields = z.strictObject({
  roomSize: z.number().positive().nullish(),
  areaUnit: areaUnit.nullish(),
  sharingType: z.enum(["SINGLE", "DOUBLE", "TRIPLE", "FOUR", "FIVE_PLUS"]),
  totalBeds: z.int32().positive().nullish(),
  availableBeds: z.int32().min(0).nullish(),
  genderPreference: z.enum(["MALE", "FEMALE", "ANY"]),
  attachedBathroom: z.boolean().default(false),
  balcony: z.boolean().default(false),
  furnished: z.boolean().default(false),
  foodAvailable: z.boolean().default(false),
  foodType: z.string().nullish(),
  monthlyRent: z.number().positive("Monthly rent must be positive"),
  securityDeposit: z.number().min(0).nullish(),
  maintenanceCharge: z.number().min(0).nullish(),
});

function validFloor(d: z.infer<typeof flatFields>) {
  return d.floor == null || d.totalFloors == null || d.floor <= d.totalFloors;
}

const floorError = { message: "Floor cannot exceed total floors", path: ["floor"] };
const checkedFlat = flatFields.refine(validFloor, floorError);
const checkedPG = pgFields.refine(
  d => d.availableBeds == null || d.totalBeds == null || d.availableBeds <= d.totalBeds,
  { message: "Available beds cannot exceed total beds", path: ["availableBeds"] },
);

export const plotPropertySchema = basePropertySchema.extend({
  type: z.literal("PLOT"),
  listingFor: z.literal("SALE"),
  details: plotDetailsSchema,
});

export const flatPropertySchema = basePropertySchema.extend({
  type: z.literal("FLAT"),
  listingFor: z.enum(["SALE", "RENT"]),
  details: checkedFlat,
});

export const pgPropertySchema = basePropertySchema.extend({
  price: z.number().positive().optional(),
  type: z.literal("PG_ROOM"),
  listingFor: z.literal("RENT"),
  details: checkedPG,
});

export const propertySchema = z.discriminatedUnion("type", [
  plotPropertySchema,
  flatPropertySchema,
  pgPropertySchema,
]).transform(value => value.type === "PG_ROOM"
  ? { ...value, price: value.details.monthlyRent }
  : value);

export type PropertySchemaInput = z.infer<typeof propertySchema>;
export type PlotDetailsInput = z.infer<typeof plotDetailsSchema>;
export type FlatDetailsInput = z.infer<typeof checkedFlat>;
export type PGDetailsInput = z.infer<typeof checkedPG>;

export const leadSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  phone: z.string().trim().regex(/^\+?[\d ()-]+$/, "Enter a valid phone number")
    .refine(value => /^\d{10,15}$/.test(value.replace(/\D/g, "")), "Enter 10–15 digits"),
  email: z.string().email("Invalid email"),
  message: z.string().optional(),
});

// Validate the requested keys first. Cross-field rules run against the merged
// record so a partial change cannot bypass constraints on its sibling fields.
const patchSchema = basePropertySchema.partial().extend({
  type: z.enum(["FLAT", "PLOT", "PG_ROOM"]).optional(),
  listingFor: z.enum(["SALE", "RENT"]).optional(),
  status: z.enum(["ACTIVE", "SOLD", "RENTED"]).optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});

type StoredListing = Pick<import("@/types").PropertyWithDetails,
  "type" | "listingFor" | "flatDetails" | "plotDetails" | "pgDetails">;

function invalid(field: string, message: string): never {
  throw new z.ZodError([{ code: "custom", path: [field], message }]);
}

function mergeDetails<T extends { id: string; propertyId: string }>(
  stored: T, changes: Record<string, unknown>,
) {
  const { id, propertyId, ...fields } = stored;
  return { ...fields, ...changes };
}

export function parsePropertyPatch(input: unknown, stored: StoredListing) {
  const { type, listingFor, details, ...common } = patchSchema.parse(input);
  if (type && type !== stored.type) invalid("type", "Property type cannot be changed");
  if (listingFor && listingFor !== stored.listingFor) {
    invalid("listingFor", "Listing intent cannot be changed");
  }
  if (common.status && !listingStatuses(stored.listingFor).some(s => s === common.status)) {
    invalid("status", "Status does not match this listing");
  }
  if (!Object.keys(common).length && !Object.keys(details ?? {}).length) {
    invalid("property", "No changes supplied");
  }

  if (stored.type === "PG_ROOM" && stored.pgDetails) {
    const changes = { ...details };
    if (common.price !== undefined) {
      if ("monthlyRent" in changes && changes.monthlyRent !== common.price) {
        invalid("price", "Price must match monthly rent");
      }
      changes.monthlyRent = common.price;
    }
    const room = checkedPG.parse(mergeDetails(stored.pgDetails, changes));
    return { type: stored.type, common: { ...common, price: room.monthlyRent }, details: room };
  }
  if (stored.type === "FLAT" && stored.flatDetails) {
    const merged = mergeDetails(stored.flatDetails, details ?? {});
    // Migrated flats can have an unknown bath count. Never accept a new zero.
    const schema = stored.flatDetails.bathrooms === 0 && details?.bathrooms === undefined
      ? flatFields.extend({ bathrooms: z.literal(0) }).refine(validFloor, floorError)
      : checkedFlat;
    return { type: stored.type, common, details: schema.parse(merged) };
  }
  if (stored.type === "PLOT" && stored.plotDetails) {
    const schema = stored.plotDetails.plotType === "UNSPECIFIED"
      ? plotDetailsSchema.extend({ plotType: plotDetailsSchema.shape.plotType.or(z.literal("UNSPECIFIED")) })
      : plotDetailsSchema;
    return { type: stored.type, common, details: schema.parse(mergeDetails(stored.plotDetails, details ?? {})) };
  }
  return invalid("details", "Missing property details. Review the listing before editing.");
}
