import { z } from "zod";
import { ADVANCE_PCT_OPTIONS, QUOTE_VALIDITY_HOURS_DEFAULT } from "@/lib/constants";

export const quoteSchema = z
  .object({
    listing_id: z.uuid().optional(),
    rfq_id: z.uuid().optional(),
    price_per_unit: z.coerce.number().positive("Price must be greater than zero"),
    quantity: z.coerce.number().positive("Quantity must be greater than zero"),
    validity_hours: z.coerce
      .number()
      .int()
      .min(1)
      .max(24 * 14)
      .default(QUOTE_VALIDITY_HOURS_DEFAULT),
    advance_pct: z.coerce
      .number()
      .refine(
        (v): v is (typeof ADVANCE_PCT_OPTIONS)[number] =>
          ADVANCE_PCT_OPTIONS.includes(v as (typeof ADVANCE_PCT_OPTIONS)[number]),
        "Pick a valid advance percentage"
      ),
    delivery_terms: z.string().trim().max(500).optional().or(z.literal("")),
    loading_terms: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine((q) => q.listing_id || q.rfq_id, {
    message: "A quote must reference a listing or an RFQ",
  });

export type QuoteInput = z.infer<typeof quoteSchema>;

export const counterQuoteSchema = z.object({
  quote_id: z.uuid(),
  price_per_unit: z.coerce.number().positive("Price must be greater than zero"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  advance_pct: z.coerce
    .number()
    .refine(
      (v): v is (typeof ADVANCE_PCT_OPTIONS)[number] =>
        ADVANCE_PCT_OPTIONS.includes(v as (typeof ADVANCE_PCT_OPTIONS)[number]),
      "Pick a valid advance percentage"
    ),
  validity_hours: z.coerce
    .number()
    .int()
    .min(1)
    .max(24 * 14)
    .default(QUOTE_VALIDITY_HOURS_DEFAULT),
});
