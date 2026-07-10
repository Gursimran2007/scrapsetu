import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { getTaxonomy } from "@/lib/taxonomy";
import { RfqForm } from "@/components/rfqs/rfq-form";

export default async function EditRfqPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const business = await requireBusiness();

  const supabase = await createClient();
  const { data: rfq } = await supabase
    .from("rfqs")
    .select("*")
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!rfq) notFound();

  const taxonomy = await getTaxonomy();
  const t = await getTranslations("rfqs");

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">{t("editRfq")}</h1>
      <RfqForm
        defaultCity={business.city}
        defaultState={business.state}
        taxonomy={taxonomy}
        rfq={rfq}
      />
    </div>
  );
}
