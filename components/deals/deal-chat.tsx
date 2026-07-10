"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SendHorizonal } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { sendDealMessageAction } from "@/app/actions/deals";
import { containsContactDetails } from "@/lib/contact-masking";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

interface DealChatProps {
  dealId: string;
  ownBusinessId: string;
  ownUserId: string;
  counterpartyName: string;
  initialMessages: Tables<"deal_messages">[];
}

export function DealChat({
  dealId,
  ownBusinessId,
  counterpartyName,
  initialMessages,
}: DealChatProps) {
  const t = useTranslations("deals");
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`deal-messages-${dealId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "deal_messages",
          filter: `deal_id=eq.${dealId}`,
        },
        (payload) => {
          const message = payload.new as Tables<"deal_messages">;
          setMessages((prev) =>
            prev.some((m) => m.id === message.id) ? prev : [...prev, message]
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [dealId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    if (containsContactDetails(body)) {
      toast.warning(t("chatMaskWarning"));
    }
    setDraft("");
    startTransition(async () => {
      const result = await sendDealMessageAction({ deal_id: dealId, body });
      if (result?.error) {
        toast.error(result.error);
        setDraft(body);
      }
    });
  }

  return (
    <Card className="flex h-105 flex-col">
      <CardHeader>
        <CardTitle className="text-base">{t("chatTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1"
        >
          {!messages.length && (
            <p className="pt-8 text-center text-sm text-muted-foreground">
              {t("chatEmpty")}
            </p>
          )}
          {messages.map((message) => {
            const own = message.sender_business_id === ownBusinessId;
            return (
              <div
                key={message.id}
                className={cn("flex", own ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-1.5 text-sm",
                    own
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground"
                  )}
                >
                  {!own && (
                    <p className="text-[10px] font-medium opacity-70">
                      {counterpartyName}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                </div>
              </div>
            );
          })}
        </div>
        <form onSubmit={send} className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("chatPlaceholder")}
            maxLength={2000}
          />
          <Button type="submit" size="icon" disabled={isPending || !draft.trim()} aria-label={t("chatSend")}>
            <SendHorizonal className="size-4" />
          </Button>
        </form>
        <p className="text-[11px] leading-tight text-muted-foreground">
          {t("chatMaskNotice")}
        </p>
      </CardContent>
    </Card>
  );
}
