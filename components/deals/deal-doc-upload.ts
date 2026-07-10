import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";

/** Compress + upload a deal-room image; returns the storage path. */
export async function uploadDealImage(
  dealId: string,
  kind: string,
  file: File
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  const compressed = await compressImage(file);
  const path = `${dealId}/${kind}-${crypto.randomUUID()}.jpg`;
  const supabase = createClient();
  const { error } = await supabase.storage
    .from("deal-docs")
    .upload(path, compressed, { contentType: "image/jpeg" });
  if (error) throw new Error(error.message);
  return path;
}
