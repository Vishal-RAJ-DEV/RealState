import { z } from "zod";

export const emailSchema = z.string().trim().max(254).email("Invalid email");
export const phoneSchema = z.string().trim().max(32).regex(/^\+?[\d ()-]+$/, "Enter a valid phone number")
  .refine(value => /^\d{10,15}$/.test(value.replace(/\D/g, "")), "Enter 10–15 digits");

export const profileSchema = z.strictObject({
  name: z.string().trim().min(2, "Enter at least two characters").max(100),
  phone: phoneSchema,
});

export const passwordSchema = z.string().min(8, "Use at least 8 characters")
    .refine(value => value.trim().length > 0, "Password cannot be blank")
    .refine(value => new TextEncoder().encode(value).length <= 72, "Use at most 72 bytes for the password");

export const registerSchema = profileSchema.extend({
  email: emailSchema.toLowerCase(),
  phone: phoneSchema.optional(),
  password: passwordSchema,
});

// Existing accounts can have passwords created under the previous signup rules.
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export function canLinkGoogle(hasPassword: boolean, googleAccounts: number) {
  // Only legacy Google-only users need to acquire a provider ID on their next login.
  return !hasPassword && googleAccounts === 0;
}
