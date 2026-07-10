import type { Metadata } from "next";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Contact",
  description: "Reach the ScrapSetu deal desk for onboarding, deals and support.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <h1 className="text-3xl font-bold">Contact the deal desk</h1>
      <p className="text-muted-foreground">
        The deal desk coordinates onboarding, KYC, pickups and settlements.
        Traders on the road: WhatsApp works best.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="space-y-1 p-4">
            <Phone className="size-5 text-brand" aria-hidden />
            <p className="font-medium">Phone</p>
            <p className="text-sm text-muted-foreground">+91 98765 00000</p>
            <p className="text-xs text-muted-foreground">Mon–Sat, 9am–7pm IST</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <MessageCircle className="size-5 text-brand" aria-hidden />
            <p className="font-medium">WhatsApp</p>
            <p className="text-sm text-muted-foreground">+91 98765 00000</p>
            <p className="text-xs text-muted-foreground">Fastest response</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 p-4">
            <Mail className="size-5 text-brand" aria-hidden />
            <p className="font-medium">Email</p>
            <p className="text-sm text-muted-foreground">desk@scrapsetu.in</p>
            <p className="text-xs text-muted-foreground">For documents & disputes</p>
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">
        Contact details above are placeholders for the pilot launch — replace
        with the live deal-desk numbers before going to production.
      </p>
    </div>
  );
}
