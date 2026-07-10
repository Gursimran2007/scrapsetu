"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { ActionResult } from "@/app/actions/business";

export async function markNotificationsReadAction(): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ status: "read" })
    .eq("user_id", user.id)
    .eq("status", "sent");
  if (error) return { error: error.message };

  revalidatePath("/app/notifications");
  revalidatePath("/app", "layout");
  return {};
}
