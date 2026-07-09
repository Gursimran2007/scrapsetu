import { getTranslations } from "next-intl/server";
import { requireBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/actions/auth";
import { KycStatusBadge } from "@/components/kyc-status-badge";
import { DocumentUploader } from "@/components/profile/document-uploader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { BusinessDocumentKind } from "@/lib/database.types";

const DOC_KINDS: BusinessDocumentKind[] = [
  "gst_certificate",
  "premises_photo",
  "cancelled_cheque",
];

export default async function ProfilePage() {
  const business = await requireBusiness();
  const t = await getTranslations("profile");

  const supabase = await createClient();
  const { data: documents } = await supabase
    .from("business_documents")
    .select("kind, uploaded_at")
    .eq("business_id", business.id)
    .order("uploaded_at", { ascending: false });

  const latestByKind = new Map<BusinessDocumentKind, string>();
  for (const doc of documents ?? []) {
    if (!latestByKind.has(doc.kind)) latestByKind.set(doc.kind, doc.uploaded_at);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{business.legal_name}</h1>
          {business.trade_name && (
            <p className="text-muted-foreground">{business.trade_name}</p>
          )}
        </div>
        <KycStatusBadge status={business.kyc_status} />
      </div>

      {business.kyc_status === "rejected" && business.kyc_rejection_reason && (
        <Alert variant="destructive">
          <AlertTitle>{t("rejectedTitle")}</AlertTitle>
          <AlertDescription>{business.kyc_rejection_reason}</AlertDescription>
        </Alert>
      )}
      {business.kyc_status === "pending_review" && (
        <Alert>
          <AlertTitle>{t("pendingTitle")}</AlertTitle>
          <AlertDescription>{t("pendingBody")}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t("detailsTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <p>
            <span className="text-muted-foreground">{t("typeLabel")}: </span>
            {business.type}
          </p>
          <p>
            <span className="text-muted-foreground">{t("rolesLabel")}: </span>
            {[
              business.roles.buyer ? t("roleBuyer") : null,
              business.roles.seller ? t("roleSeller") : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {business.gstin && (
            <p className="font-mono">
              <span className="font-sans text-muted-foreground">GSTIN: </span>
              {business.gstin}
            </p>
          )}
          {business.is_international && (
            <p>
              <span className="text-muted-foreground">{t("countryLabel")}: </span>
              {business.country}
            </p>
          )}
          <p>
            <span className="text-muted-foreground">{t("locationLabel")}: </span>
            {business.city}, {business.state}
            {business.pin ? ` – ${business.pin}` : ""}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("documentsTitle")}</CardTitle>
          <CardDescription>{t("documentsSubtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {DOC_KINDS.map((kind) => (
            <DocumentUploader
              key={kind}
              businessId={business.id}
              kind={kind}
              uploadedAt={latestByKind.get(kind) ?? null}
            />
          ))}
        </CardContent>
      </Card>

      <form action={signOutAction}>
        <Button type="submit" variant="outline">
          {t("signOut")}
        </Button>
      </form>
    </div>
  );
}
