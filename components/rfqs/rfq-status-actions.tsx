"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { MoreVertical } from "lucide-react";
import { changeRfqStatusAction } from "@/app/actions/rfqs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RfqStatus } from "@/lib/database.types";

export function RfqStatusActions({
  rfqId,
  status,
}: {
  rfqId: string;
  status: RfqStatus;
}) {
  const t = useTranslations("rfqs");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function run(action: "cancel" | "fulfil" | "reopen") {
    startTransition(async () => {
      const result = await changeRfqStatusAction({ id: rfqId, action });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  const items = [
    { action: "fulfil" as const, label: t("actionFulfil"), show: status === "active" || status === "matched" },
    { action: "reopen" as const, label: t("actionReopen"), show: status === "cancelled" || status === "expired" },
    { action: "cancel" as const, label: t("actionCancel"), show: status === "active", destructive: true },
  ].filter((i) => i.show);

  if (!items.length) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={isPending} aria-label={t("actions")}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((i) => (
          <DropdownMenuItem
            key={i.action}
            variant={i.destructive ? "destructive" : "default"}
            onSelect={() => run(i.action)}
          >
            {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
