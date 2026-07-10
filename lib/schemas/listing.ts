import { z } from "zod";
import { ADVANCE_PCT_OPTIONS } from "@/lib/constants";

export const listingSchema = z
  .object({
    grade_id: z.uuid("Pick a material grade"),
    quantity: z.coerce.number().positive("Quantity must be greater than zero"),
    unit: z.enum(["MT", "KG"]),
    price_expectation: z.coerce
      .number()
      .positive("Price must be greater than zero")
      .optional(),
    is_negotiable: z.boolean(),
    city: z.string().trim().min(2, "City is required").max(100),
    state: z.string().trim().min(2, "State is required").max(100),
    address: z.string().trim().max(500).optional().or(z.literal("")),
    available_from: z.iso.date().optional().or(z.literal("")),
    available_until: z.iso.date().optional().or(z.literal("")),
    loading_responsibility: z.enum(["seller", "buyer", "negotiable"]),
    advance_pct: z.coerce
      .number()
      .refine(
        (v): v is (typeof ADVANCE_PCT_OPTIONS)[number] =>
          ADVANCE_PCT_OPTIONS.includes(v as (typeof ADVANCE_PCT_OPTIONS)[number]),
        "Pick a valid advance percentage"
      ),
    description: z.string().trim().max(2000).optional().or(z.literal("")),
    is_import: z.boolean(),
    origin_country: z.string().trim().max(100).optional().or(z.literal("")),
    incoterm: z.enum(["FOB", "CIF", "CFR"]).optional(),
    photos: z
      .array(z.string().min(1))
      .min(1, "Add at least one photo")
      .max(8, "Maximum 8 photos"),
  })
  .refine((data) => !data.is_import || (data.origin_country && data.incoterm), {
    message: "Import listings need an origin country and incoterm",
    path: ["origin_country"],
  });

export type ListingInput = z.infer<typeof listingSchema>;
