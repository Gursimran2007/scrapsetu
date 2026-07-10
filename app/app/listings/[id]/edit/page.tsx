import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { getTaxonomy } from "@/lib/taxonomy";
import { ListingForm } from "@/components/listings/listing-form";

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const business = await requireBusiness();

  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select("*")
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!listing) notFound();

  const taxonomy = await getTaxonomy();
  const t = await getTranslations("listings");

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">{t("editListing")}</h1>
      <ListingForm
        businessId={business.id}
        isInternational={business.is_international}
        defaultCity={business.city}
        defaultState={business.state}
        taxonomy={taxonomy}
        listing={listing}
      />
    </div>
  );
}
