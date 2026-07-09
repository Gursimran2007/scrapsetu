import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

/** Admin role lives in JWT app_metadata (set by seed / ops tooling). */
export function isAdminUser(user: User): boolean {
  return user.app_metadata?.app_role === "admin";
}

export async function requireUser(): Promise<User> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!isAdminUser(user)) redirect("/app");
  return user;
}
