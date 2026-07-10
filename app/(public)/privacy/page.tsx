import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Privacy Policy",
  robots: { index: false },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-bold">Privacy Policy</h1>
        <Badge variant="destructive">DRAFT — for legal review</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        Draft aligned to India&rsquo;s DPDP Act, 2023. Review by counsel
        required before launch.
      </p>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">What we collect</h2>
        <p className="text-muted-foreground">
          Phone number (for OTP sign-in), business details (legal name, GSTIN,
          address), KYC documents you upload, listings, RFQs, quotes, deal
          records, in-platform messages and payment records against deals.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">How we use it</h2>
        <p className="text-muted-foreground">
          To verify businesses, match supply with demand, run the deal
          lifecycle, prevent fraud and disintermediation (including automated
          filtering of contact details in chat until deal confirmation), send
          transactional notifications (SMS/WhatsApp/in-app) and meet legal
          obligations.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">What others see</h2>
        <p className="text-muted-foreground">
          Public listings show material, quantity, indicative price and
          city/state — never your identity, exact address or phone number.
          Counterparties see your business identity and contact details only
          after a deal reaches the confirmed (advance-paid) stage.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Storage & processors</h2>
        <p className="text-muted-foreground">
          Data is stored with our cloud providers (Supabase/PostgreSQL, Vercel)
          and shared with notification and payment processors strictly to
          deliver the service. KYC documents live in access-controlled private
          storage.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Your rights</h2>
        <p className="text-muted-foreground">
          You may request access, correction or deletion of your data by
          contacting the deal desk. Deal records may be retained where required
          for tax and legal compliance.
        </p>
      </section>
    </div>
  );
}
