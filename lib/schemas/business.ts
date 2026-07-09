import { z } from "zod";
import { BUSINESS_TYPES } from "@/lib/constants";
import { isValidGstin } from "@/lib/gst/gstin";

const baseFields = {
  legal_name: z.string().trim().min(2, "Legal name is required").max(200),
  trade_name: z.string().trim().max(200).optional().or(z.literal("")),
  type: z.enum(BUSINESS_TYPES),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State is required").max(100),
  roles: z.object({
    buyer: z.boolean(),
    seller: z.boolean(),
  }).refine((r) => r.buyer || r.seller, "Pick at least one of buyer / seller"),
};

export const indianBusinessSchema = z.object({
  ...baseFields,
  is_international: z.literal(false),
  gstin: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine(isValidGstin, "Enter a valid 15-character GSTIN"),
  pin: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit PIN code"),
});

export const foreignBusinessSchema = z.object({
  ...baseFields,
  is_international: z.literal(true),
  country: z.string().trim().min(2, "Country is required").max(100),
  registration_number: z
    .string()
    .trim()
    .min(2, "Company registration number is required")
    .max(100),
  export_license: z.string().trim().max(200).optional().or(z.literal("")),
  iec_counterpart: z.string().trim().max(100).optional().or(z.literal("")),
});

export const businessProfileSchema = z.discriminatedUnion("is_international", [
  indianBusinessSchema,
  foreignBusinessSchema,
]);

export type BusinessProfileInput = z.infer<typeof businessProfileSchema>;

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9][0-9]{7,14}$/, "Enter a phone number with country code, e.g. +91XXXXXXXXXX");

export const otpSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{6}$/, "Enter the 6-digit code");
