"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { MoreVertical } from "lucide-react";
import { changeListingStatusAction } from "@/app/actions/listings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ListingStatus } from "@/lib/database.types";

type StatusAction = "activate" | "remove" | "mark_sold" | "renew";

export function ListingStatusActions({
  listingId,
  status,
}: {
  listingId: string;
  status: ListingStatus;
}) {
  const t = useTranslations("listings");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function run(action: StatusAction) {
    startTransition(async () => {
      const result = await changeListingStatusAction({ id: listingId, action });
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  const items: { action: StatusAction; label: string; show: boolean; destructive?: boolean }[] = [
    { action: "activate", label: t("actionActivate"), show: status === "draft" },
    { action: "renew", label: t("actionRenew"), show: status === "expired" || status === "active" },
    { action: "mark_sold", label: t("actionMarkSold"), show: status === "active" },
    { action: "remove", label: t("actionRemove"), show: status !== "in_deal", destructive: true },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={isPending} aria-label={t("actions")}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items
          .filter((i) => i.show)
          .map((i) => (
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
