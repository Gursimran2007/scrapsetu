import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_LOCALE, type Locale } from "@/lib/locale";
import {
  getNotificationProvider,
  type Recipient,
} from "@/lib/notifications/provider";
import type { TemplateKey } from "@/lib/notifications/templates";
import type { Json } from "@/lib/database.types";

interface NotifyArgs {
  recipient: Recipient;
  templateKey: TemplateKey;
  payload: Record<string, Json | undefined>;
  locale?: Locale;
}

/**
 * §8: every event lands in the in-app inbox regardless of channel, and is
 * additionally sent through the configured provider adapter.
 */
export async function notify({
  recipient,
  templateKey,
  payload,
  locale = DEFAULT_LOCALE,
}: NotifyArgs): Promise<void> {
  const admin = createAdminClient();

  const { error: inboxError } = await admin.from("notifications").insert({
    user_id: recipient.userId,
    channel: "in_app",
    template_key: templateKey,
    payload: payload as Json,
    status: "sent",
  });
  if (inboxError) {
    console.error(`[notify] inbox insert failed: ${inboxError.message}`);
  }

  try {
    const provider = getNotificationProvider();
    await provider.send(recipient, templateKey, payload, locale);
  } catch (error) {
    // Channel failures must never break the triggering transaction.
    console.error(`[notify] provider send failed:`, error);
  }
}

export async function notifyMany(
  args: Omit<NotifyArgs, "recipient">,
  recipients: Recipient[]
): Promise<void> {
  await Promise.all(
    recipients.map((recipient) => notify({ ...args, recipient }))
  );
}
