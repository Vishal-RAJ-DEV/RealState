const squareFeet = {
  SQ_FT: 1,
  SQ_YARD: 9,
  SQ_METER: 1 / 0.09290304,
  ACRE: 43560,
  HECTARE: 10000 / 0.09290304,
};

export function toSquareFeet(area?: number | null, unit?: string | null) {
  // Older flat and room forms stored square feet without a unit.
  const key = unit ?? "SQ_FT";
  if (!area || area <= 0 || !Object.hasOwn(squareFeet, key)) return 0;
  return area * squareFeet[key as keyof typeof squareFeet];
}

export function areaLabel(unit?: string | null) {
  switch (unit) {
    case "SQ_YARD": return "sq yd";
    case "SQ_METER": return "m²";
    case "ACRE": return "acres";
    case "HECTARE": return "ha";
    case "SQ_FT": return "sqft";
    default: return unit ?? "sqft";
  }
}

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export const formatAmount = (value: number) => rupees.format(value);

export const statusLabels = { ACTIVE: "Active", SOLD: "Sold", RENTED: "Rented" } as const;

export function listingStatuses(intent: "SALE" | "RENT") {
  return intent === "SALE" ? ["ACTIVE", "SOLD"] as const : ["ACTIVE", "RENTED"] as const;
}
