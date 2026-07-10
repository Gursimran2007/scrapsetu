import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { getTaxonomy } from "@/lib/taxonomy";
import { RfqForm } from "@/components/rfqs/rfq-form";

export default async function NewRfqPage() {
  const business = await requireBusiness();
  const taxonomy = await getTaxonomy();
  const t = await getTranslations("rfqs");

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{t("newRfq")}</h1>
        <p className="text-muted-foreground">{t("newRfqSubtitle")}</p>
      </div>
      <RfqForm
        defaultCity={business.city}
        defaultState={business.state}
        taxonomy={taxonomy}
      />
    </div>
  );
}
