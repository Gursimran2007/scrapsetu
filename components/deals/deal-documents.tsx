"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Paperclip } from "lucide-react";
import { recordDealDocumentAction } from "@/app/actions/deals";
import { uploadDealImage } from "@/components/deals/deal-doc-upload";
import { formatDateTimeIst } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DealDocumentKind, Tables } from "@/lib/database.types";

type SignedDocument = Tables<"deal_documents"> & { signedUrl: string | null };

const UPLOAD_KINDS: DealDocumentKind[] = [
  "invoice",
  "eway_bill",
  "lc_copy",
  "other",
];

export function DealDocuments({
  dealId,
  documents,
}: {
  dealId: string;
  documents: SignedDocument[];
}) {
  const t = useTranslations("deals");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<DealDocumentKind>("invoice");
  const [isPending, startTransition] = useTransition();

  function onFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    startTransition(async () => {
      try {
        const path = await uploadDealImage(dealId, kind, file);
        const result = await recordDealDocumentAction({
          deal_id: dealId,
          kind,
          storage_path: path,
        });
        if (result?.error) throw new Error(result.error);
        toast.success(t("docUploaded"));
        router.refresh();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error));
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">{t("documentsTitle")}</CardTitle>
        <div className="flex items-center gap-2">
          <Select value={kind} onValueChange={(v) => setKind(v as DealDocumentKind)}>
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UPLOAD_KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {t(`docKinds.${k}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => inputRef.current?.click()}
          >
            <Paperclip className="size-4" aria-hidden />
            {isPending ? t("uploading") : t("docUpload")}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChosen}
          />
        </div>
      </CardHeader>
      <CardContent>
        {!documents.length ? (
          <p className="text-sm text-muted-foreground">{t("docsEmpty")}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {documents.map((doc) => (
              <figure key={doc.id} className="space-y-1">
                {doc.signedUrl ? (
                  <a href={doc.signedUrl} target="_blank" rel="noreferrer">
                    <Image
                      src={doc.signedUrl}
                      alt={t(`docKinds.${doc.kind}`)}
                      width={300}
                      height={200}
                      className="h-28 w-full rounded-md border object-cover"
                    />
                  </a>
                ) : (
                  <div className="flex h-28 items-center justify-center rounded-md border bg-muted text-xs text-muted-foreground">
                    {t(`docKinds.${doc.kind}`)}
                  </div>
                )}
                <figcaption className="text-xs text-muted-foreground">
                  {t(`docKinds.${doc.kind}`)} ·{" "}
                  {formatDateTimeIst(doc.created_at)}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
