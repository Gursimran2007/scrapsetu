import { publicEnv } from "@/lib/env";

/** Public URL for a photo in the listing-photos bucket. */
export function listingPhotoUrl(path: string): string {
  return `${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-photos/${path}`;
}
