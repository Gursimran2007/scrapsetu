import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { getTaxonomy } from "@/lib/taxonomy";
import { ListingForm } from "@/components/listings/listing-form";

export default async function NewListingPage() {
  const business = await requireBusiness();
  const taxonomy = await getTaxonomy();
  const t = await getTranslations("listings");

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{t("newListing")}</h1>
        <p className="text-muted-foreground">{t("newListingSubtitle")}</p>
      </div>
      <ListingForm
        businessId={business.id}
        isInternational={business.is_international}
        defaultCity={business.city}
        defaultState={business.state}
        taxonomy={taxonomy}
      />
    </div>
  );
}
