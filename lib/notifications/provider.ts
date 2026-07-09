import "server-only";
import { serverEnv } from "@/lib/env.server";
import type { Locale } from "@/lib/locale";
import { renderTemplate, type TemplateKey } from "@/lib/notifications/templates";

export interface Recipient {
  userId: string;
  phone?: string;
}

export interface SendResult {
  ok: boolean;
  providerId?: string;
  error?: string;
}

export interface NotificationProvider {
  send(
    to: Recipient,
    templateKey: TemplateKey,
    payload: Record<string, unknown>,
    locale: Locale
  ): Promise<SendResult>;
}

/** Dev adapter: renders the template and logs to the server console. */
class DevConsoleProvider implements NotificationProvider {
  async send(
    to: Recipient,
    templateKey: TemplateKey,
    payload: Record<string, unknown>,
    locale: Locale
  ): Promise<SendResult> {
    const body = renderTemplate(templateKey, payload, locale);
    console.log(
      `[notification:console] to=${to.userId}${to.phone ? ` (${to.phone})` : ""} template=${templateKey} locale=${locale}\n  ${body}`
    );
    return { ok: true, providerId: `console-${Date.now()}` };
  }
}

/**
 * Production stub — WhatsApp via Gupshup (https://www.gupshup.io).
 * Setup: create a Gupshup WhatsApp app, register the §8 template keys as
 * approved HSM templates, set GUPSHUP_API_KEY + GUPSHUP_SOURCE_NUMBER and
 * NOTIFICATION_PROVIDER=gupshup. Implement send() against
 * POST https://api.gupshup.io/wa/api/v1/template/msg.
 */
class GupshupWhatsAppProvider implements NotificationProvider {
  async send(): Promise<SendResult> {
    throw new Error(
      "GupshupWhatsAppProvider is a stub. Implement lib/notifications/provider.ts against the Gupshup template-message API."
    );
  }
}

/**
 * Production stub — SMS via MSG91 (https://msg91.com).
 * Setup: create DLT-approved flow templates for the §8 keys, set
 * MSG91_AUTH_KEY + MSG91_SENDER_ID and NOTIFICATION_PROVIDER=msg91.
 * Implement send() against POST https://control.msg91.com/api/v5/flow/.
 */
class Msg91SmsProvider implements NotificationProvider {
  async send(): Promise<SendResult> {
    throw new Error(
      "Msg91SmsProvider is a stub. Implement lib/notifications/provider.ts against the MSG91 flow API."
    );
  }
}

export function getNotificationProvider(): NotificationProvider {
  switch (serverEnv.NOTIFICATION_PROVIDER) {
    case "gupshup":
      return new GupshupWhatsAppProvider();
    case "msg91":
      return new Msg91SmsProvider();
    default:
      return new DevConsoleProvider();
  }
}
