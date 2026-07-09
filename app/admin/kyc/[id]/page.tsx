import Image from "next/image";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateTimeIst } from "@/lib/format";
import { KycStatusBadge } from "@/components/kyc-status-badge";
import { KycActions } from "@/components/admin/kyc-actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const DOC_LABELS: Record<string, string> = {
  gst_certificate: "GST certificate",
  premises_photo: "Shop / factory photo",
  cancelled_cheque: "Cancelled cheque",
};

export default async function KycReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!business) notFound();

  const { data: documents } = await admin
    .from("business_documents")
    .select("*")
    .eq("business_id", id)
    .order("uploaded_at", { ascending: false });

  const signedDocs = await Promise.all(
    (documents ?? []).map(async (doc) => {
      const { data } = await admin.storage
        .from("business-docs")
        .createSignedUrl(doc.storage_path, 60 * 10);
      return { ...doc, signedUrl: data?.signedUrl ?? null };
    })
  );

  return (
    <div className="max-w-3xl space-y-6">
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
          <AlertTitle>Previously rejected</AlertTitle>
          <AlertDescription>{business.kyc_rejection_reason}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Business details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <p>
            <span className="text-muted-foreground">Type: </span>
            <Badge variant="outline">{business.type}</Badge>
          </p>
          <p>
            <span className="text-muted-foreground">Roles: </span>
            {[
              business.roles.buyer ? "Buyer" : null,
              business.roles.seller ? "Seller" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {business.is_international ? (
            <>
              <p>
                <span className="text-muted-foreground">Country: </span>
                {business.country}
              </p>
              <p>
                <span className="text-muted-foreground">Registration #: </span>
                {business.registration_number ?? "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Export license: </span>
                {business.export_license ?? "—"}
              </p>
              <p>
                <span className="text-muted-foreground">IEC counterpart: </span>
                {business.iec_counterpart ?? "—"}
              </p>
            </>
          ) : (
            <p className="font-mono">
              <span className="font-sans text-muted-foreground">GSTIN: </span>
              {business.gstin}
            </p>
          )}
          <p>
            <span className="text-muted-foreground">Location: </span>
            {[business.address, business.city, business.state, business.pin]
              .filter(Boolean)
              .join(", ")}
          </p>
          <p>
            <span className="text-muted-foreground">Applied: </span>
            {formatDateTimeIst(business.created_at)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
        </CardHeader>
        <CardContent>
          {!signedDocs.length ? (
            <p className="text-sm text-muted-foreground">
              No documents uploaded yet.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {signedDocs.map((doc) => (
                <figure key={doc.id} className="space-y-1">
                  <figcaption className="text-sm font-medium">
                    {DOC_LABELS[doc.kind] ?? doc.kind}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTimeIst(doc.uploaded_at)}
                    </span>
                  </figcaption>
                  {doc.signedUrl ? (
                    <a href={doc.signedUrl} target="_blank" rel="noreferrer">
                      <Image
                        src={doc.signedUrl}
                        alt={DOC_LABELS[doc.kind] ?? doc.kind}
                        width={400}
                        height={300}
                        className="h-40 w-full rounded-md border object-cover"
                      />
                    </a>
                  ) : (
                    <p className="text-xs text-destructive">
                      Could not sign URL for {doc.storage_path}
                    </p>
                  )}
                </figure>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <KycActions businessId={business.id} />
    </div>
  );
}
