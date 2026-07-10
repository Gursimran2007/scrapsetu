"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ImagePlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { listingPhotoUrl } from "@/lib/storage";
import { Button } from "@/components/ui/button";

interface PhotoUploaderProps {
  businessId: string;
  photos: string[];
  onChange: (photos: string[]) => void;
  max?: number;
}

export function PhotoUploader({
  businessId,
  photos,
  onChange,
  max = 8,
}: PhotoUploaderProps) {
  const t = useTranslations("listings");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onFilesChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;

    const room = max - photos.length;
    if (files.length > room) {
      toast.error(t("tooManyPhotos", { max }));
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const uploaded: string[] = [];
    try {
      for (const file of files) {
        if (!file.type.startsWith("image/")) continue;
        const compressed = await compressImage(file);
        const path = `${businessId}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("listing-photos")
          .upload(path, compressed, { contentType: "image/jpeg" });
        if (error) throw new Error(error.message);
        uploaded.push(path);
      }
      onChange([...photos, ...uploaded]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("uploadFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-2">
        {photos.map((path) => (
          <div key={path} className="group relative aspect-square">
            <Image
              src={listingPhotoUrl(path)}
              alt=""
              fill
              sizes="150px"
              className="rounded-md border object-cover"
            />
            <button
              type="button"
              aria-label={t("removePhoto")}
              onClick={() => onChange(photos.filter((p) => p !== path))}
              className="absolute -right-1.5 -top-1.5 rounded-full bg-destructive p-0.5 text-white shadow"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        {photos.length < max && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square h-auto flex-col gap-1"
          >
            <ImagePlus className="size-5" aria-hidden />
            <span className="text-xs">
              {busy ? t("uploading") : t("addPhotos")}
            </span>
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={onFilesChosen}
      />
      <p className="text-xs text-muted-foreground">{t("photoHint")}</p>
    </div>
  );
}
