import "server-only";
import { z } from "zod";

/** Server-only environment. Never import this from a client component. */
const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  NOTIFICATION_PROVIDER: z.enum(["console", "gupshup", "msg91"]).default("console"),
  PAYMENT_PROVIDER: z.enum(["manual", "razorpay"]).default("manual"),
  GST_VERIFICATION_PROVIDER: z.enum(["format-check", "api"]).default("format-check"),
  CRON_SECRET: z.string().optional(),
});

export const serverEnv = serverEnvSchema.parse({
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  NOTIFICATION_PROVIDER: process.env.NOTIFICATION_PROVIDER,
  PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER,
  GST_VERIFICATION_PROVIDER: process.env.GST_VERIFICATION_PROVIDER,
  CRON_SECRET: process.env.CRON_SECRET,
});
