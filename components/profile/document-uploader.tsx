"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CheckCircle2, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { recordBusinessDocumentAction } from "@/app/actions/business";
import { Button } from "@/components/ui/button";
import { formatDateIst } from "@/lib/format";
import type { BusinessDocumentKind } from "@/lib/database.types";

interface DocumentUploaderProps {
  businessId: string;
  kind: BusinessDocumentKind;
  uploadedAt: string | null;
}

export function DocumentUploader({
  businessId,
  kind,
  uploadedAt,
}: DocumentUploaderProps) {
  const t = useTranslations("profile");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(Boolean(uploadedAt));
  const [uploadedLabel, setUploadedLabel] = useState(
    uploadedAt ? formatDateIst(uploadedAt) : null
  );

  async function onFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(t("imageOnly"));
      return;
    }

    setBusy(true);
    try {
      const compressed = await compressImage(file);
      const path = `${businessId}/${kind}-${Date.now()}.jpg`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("business-docs")
        .upload(path, compressed, { contentType: "image/jpeg" });
      if (uploadError) throw new Error(uploadError.message);

      const result = await recordBusinessDocumentAction({
        kind,
        storage_path: path,
      });
      if (result?.error) throw new Error(result.error);

      setDone(true);
      setUploadedLabel(formatDateIst(new Date()));
      toast.success(t("uploaded"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("uploadFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-2 text-sm">
        {done ? (
          <CheckCircle2 className="size-4 text-chart-4" aria-hidden />
        ) : (
          <Upload className="size-4 text-muted-foreground" aria-hidden />
        )}
        <div>
          <p className="font-medium">{t(`docKinds.${kind}`)}</p>
          {uploadedLabel && (
            <p className="text-xs text-muted-foreground">
              {t("uploadedOn", { date: uploadedLabel })}
            </p>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFileChosen}
      />
      <Button
        type="button"
        variant={done ? "outline" : "default"}
        size="sm"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? t("uploading") : done ? t("replace") : t("upload")}
      </Button>
    </div>
  );
}
