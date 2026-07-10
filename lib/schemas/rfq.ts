import { z } from "zod";
import { ADVANCE_PCT_OPTIONS } from "@/lib/constants";

export const rfqSchema = z.object({
  grade_id: z.uuid("Pick a material grade"),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unit: z.enum(["MT", "KG"]),
  target_price: z.coerce
    .number()
    .positive("Target price must be greater than zero")
    .optional(),
  delivery_city: z.string().trim().min(2, "Delivery city is required").max(100),
  delivery_state: z.string().trim().min(2, "Delivery state is required").max(100),
  needed_by: z.iso.date().optional().or(z.literal("")),
  frequency: z.enum(["one_time", "weekly", "monthly"]),
  quality_notes: z.string().trim().max(2000).optional().or(z.literal("")),
  advance_pct: z.coerce
    .number()
    .refine(
      (v): v is (typeof ADVANCE_PCT_OPTIONS)[number] =>
        ADVANCE_PCT_OPTIONS.includes(v as (typeof ADVANCE_PCT_OPTIONS)[number]),
      "Pick a valid advance percentage"
    ),
});

export type RfqInput = z.infer<typeof rfqSchema>;
