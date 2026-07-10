import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { formatPricePerUnit, formatQty } from "@/lib/format";
import { QuoteForm } from "@/components/quotes/quote-form";
import { Card, CardContent } from "@/components/ui/card";

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; rfq?: string }>;
}) {
  const { listing: listingId, rfq: rfqId } = await searchParams;
  if (!listingId && !rfqId) notFound();

  const business = await requireBusiness();
  if (business.kyc_status !== "verified") redirect("/app/profile");

  const t = await getTranslations("quotes");
  const supabase = await createClient();

  let context: {
    heading: string;
    summary: string;
    unit: "MT" | "KG";
    defaultPrice?: number;
    defaultQty: number;
    defaultAdvancePct: number;
  };

  if (listingId) {
    const { data: listing } = await supabase
      .from("listings")
      .select("*, material_grades(name)")
      .eq("id", listingId)
      .eq("status", "active")
      .maybeSingle();
    if (!listing || listing.business_id === business.id) notFound();
    context = {
      heading: t("quoteOnListing", { grade: listing.material_grades?.name ?? "" }),
      summary: `${formatQty(listing.quantity, listing.unit)} · ${listing.city}, ${listing.state}${
        listing.price_expectation
          ? ` · ${t("asking")} ${formatPricePerUnit(listing.price_expectation, listing.unit)}`
          : ""
      }`,
      unit: listing.unit,
      defaultPrice: listing.price_expectation ?? undefined,
      defaultQty: listing.quantity,
      defaultAdvancePct: listing.payment_terms_pref.advance_pct,
    };
  } else {
    const { data: rfq } = await supabase
      .from("rfqs")
      .select("*, material_grades(name)")
      .eq("id", rfqId!)
      .eq("status", "active")
      .maybeSingle();
    if (!rfq || rfq.business_id === business.id) notFound();
    context = {
      heading: t("quoteOnRfq", { grade: rfq.material_grades?.name ?? "" }),
      summary: `${formatQty(rfq.quantity, rfq.unit)} · ${rfq.delivery_city}, ${rfq.delivery_state}${
        rfq.target_price
          ? ` · ${t("target")} ${formatPricePerUnit(rfq.target_price, rfq.unit)}`
          : ""
      }`,
      unit: rfq.unit,
      defaultPrice: rfq.target_price ?? undefined,
      defaultQty: rfq.quantity,
      defaultAdvancePct: rfq.payment_terms.advance_pct,
    };
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{context.heading}</h1>
        <Card className="mt-3">
          <CardContent className="p-4 text-sm text-muted-foreground">
            {context.summary}
          </CardContent>
        </Card>
      </div>
      <QuoteForm
        listingId={listingId}
        rfqId={rfqId}
        unit={context.unit}
        defaultPrice={context.defaultPrice}
        defaultQty={context.defaultQty}
        defaultAdvancePct={context.defaultAdvancePct}
      />
    </div>
  );
}
