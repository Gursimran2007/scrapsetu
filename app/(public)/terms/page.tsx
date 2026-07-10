import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Terms of Service",
  robots: { index: false },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-bold">Terms of Service</h1>
        <Badge variant="destructive">DRAFT — for legal review</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        This draft is a starting point for counsel and is not legal advice. It
        must be reviewed by an Indian commercial lawyer before launch.
      </p>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">1. The platform</h2>
        <p className="text-muted-foreground">
          ScrapSetu operates a managed business-to-business marketplace for
          scrap and recycled materials. ScrapSetu is a facilitator and is not
          the buyer or seller of any material unless expressly stated. Deals
          are contracts between the buyer and the seller.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">2. Eligibility & KYC</h2>
        <p className="text-muted-foreground">
          Only registered businesses may transact. Indian businesses must hold
          a valid GSTIN; foreign sellers must provide company registration and
          export documentation. ScrapSetu may approve, reject or suspend
          accounts at its discretion, including for suspected fraud or
          misdeclared material.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">3. Deal lifecycle & escrow</h2>
        <p className="text-muted-foreground">
          Confirmed deals follow the platform lifecycle: advance payment into a
          designated account, pickup, weighbridge verification, quality check
          and settlement. Amounts are recalculated from verified weight where
          the variance exceeds the stated tolerance. Settlement to the seller
          is net of the platform commission agreed per deal.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">4. Anti-circumvention</h2>
        <p className="text-muted-foreground">
          Contact details are masked until a deal is confirmed. Attempting to
          transact off-platform with a counterparty introduced through
          ScrapSetu within 12 months of introduction is a breach of these
          terms and may lead to account termination and recovery of fees.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">5. Disputes</h2>
        <p className="text-muted-foreground">
          Quality or weight disputes must be raised within the window shown in
          the deal room, with evidence. ScrapSetu&rsquo;s deal desk will
          mediate and may release, partially release or refund escrowed
          amounts. Courts at [CITY], India have exclusive jurisdiction.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">6. Compliance</h2>
        <p className="text-muted-foreground">
          Parties are responsible for GST invoicing, e-way bills, EPR
          obligations and, for imports, IEC, PSIC and applicable BIS/MoEF&CC
          rules. ScrapSetu may require documents as a condition of settlement.
        </p>
      </section>
    </div>
  );
}
