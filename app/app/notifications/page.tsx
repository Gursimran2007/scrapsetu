import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { renderTemplate, TEMPLATE_KEYS, type TemplateKey } from "@/lib/notifications/templates";
import { formatRelative } from "@/lib/format";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/locale";

function isTemplateKey(key: string): key is TemplateKey {
  return (TEMPLATE_KEYS as readonly string[]).includes(key);
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const t = await getTranslations("notifications");
  const locale = (await getLocale()) as Locale;

  const supabase = await createClient();
  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .eq("channel", "in_app")
    .order("created_at", { ascending: false })
    .limit(100);

  const hasUnread = notifications?.some((n) => n.status === "sent") ?? false;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        {hasUnread && <MarkAllReadButton />}
      </div>

      {!notifications?.length ? (
        <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => {
            const payload =
              notification.payload &&
              typeof notification.payload === "object" &&
              !Array.isArray(notification.payload)
                ? notification.payload
                : {};
            const body = isTemplateKey(notification.template_key)
              ? renderTemplate(notification.template_key, payload, locale)
              : notification.template_key;
            const unread = notification.status === "sent";
            return (
              <Card
                key={notification.id}
                className={cn("py-0", unread && "border-brand/50 bg-brand/5")}
              >
                <CardContent className="flex items-start gap-3 p-3">
                  {unread && (
                    <span
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                      aria-hidden
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{body}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatRelative(notification.created_at)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
