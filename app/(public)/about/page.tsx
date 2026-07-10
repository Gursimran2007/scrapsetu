import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "ScrapSetu is a managed B2B marketplace for scrap and recycled materials in India — verified counterparties, weighbridge-checked weights, quality checks and escrow-protected settlement.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-bold">About ScrapSetu</h1>
      <p className="leading-relaxed text-muted-foreground">
        India recycles tens of millions of tonnes of steel, copper, aluminium,
        plastic and paper every year — yet most scrap still trades on phone
        calls, broker chains and blind trust. Short weight, grade fraud and
        payment defaults are priced into every deal.
      </p>
      <p className="leading-relaxed text-muted-foreground">
        ScrapSetu (सेतु — &ldquo;bridge&rdquo;) is a managed marketplace that
        puts a trust layer between buyer and seller: every business is
        KYC-verified, every deal runs through a structured lifecycle — RFQ,
        quote, escrowed advance, pickup, weighbridge check, quality check,
        settlement — and every event is recorded on an audit trail both sides
        can see.
      </p>
      <h2 className="text-xl font-semibold">How we make money</h2>
      <p className="leading-relaxed text-muted-foreground">
        We charge a 2–4% commission on settled deals. No listing fees, no
        subscription. If your deal doesn&rsquo;t settle, we don&rsquo;t earn.
      </p>
      <h2 className="text-xl font-semibold">Imports</h2>
      <p className="leading-relaxed text-muted-foreground">
        India imports a large share of its melting scrap. ScrapSetu onboards
        verified foreign exporters and brokers container-load offers (FOB/CIF/
        CFR) to verified Indian mills — with the same managed lifecycle and
        document trail.
      </p>
    </div>
  );
}
