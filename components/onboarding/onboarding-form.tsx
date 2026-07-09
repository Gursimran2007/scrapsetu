"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createBusinessAction } from "@/app/actions/business";
import { businessProfileSchema } from "@/lib/schemas/business";
import { BUSINESS_TYPES, INDIAN_STATES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type BusinessTypeOption = (typeof BUSINESS_TYPES)[number];

export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const [isPending, startTransition] = useTransition();

  const [isInternational, setIsInternational] = useState(false);
  const [legalName, setLegalName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [type, setType] = useState<BusinessTypeOption | "">("");
  const [buyer, setBuyer] = useState(true);
  const [seller, setSeller] = useState(true);
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pin, setPin] = useState("");
  const [country, setCountry] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [exportLicense, setExportLicense] = useState("");
  const [iecCounterpart, setIecCounterpart] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const common = {
      legal_name: legalName,
      trade_name: tradeName,
      type,
      address,
      city,
      state,
      roles: { buyer, seller },
    };
    const input = isInternational
      ? {
          ...common,
          is_international: true as const,
          country,
          registration_number: registrationNumber,
          export_license: exportLicense,
          iec_counterpart: iecCounterpart,
        }
      : { ...common, is_international: false as const, gstin, pin };

    const parsed = businessProfileSchema.safeParse(input);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    startTransition(async () => {
      const result = await createBusinessAction(parsed.data);
      if (result?.error) toast.error(result.error);
    });
  }

  const typeLabels: Record<BusinessTypeOption, string> = {
    aggregator: t("types.aggregator"),
    dismantler: t("types.dismantler"),
    mill: t("types.mill"),
    foundry: t("types.foundry"),
    recycler: t("types.recycler"),
    trader: t("types.trader"),
    foreign_exporter: t("types.foreign_exporter"),
  };

  return (
    <form onSubmit={submit}>
      <Tabs
        value={isInternational ? "foreign" : "indian"}
        onValueChange={(v) => setIsInternational(v === "foreign")}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="indian">{t("indianTab")}</TabsTrigger>
          <TabsTrigger value="foreign">{t("foreignTab")}</TabsTrigger>
        </TabsList>

        <Card className="mt-4">
          <CardContent className="space-y-4 pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="legal_name">{t("legalName")}</Label>
                <Input
                  id="legal_name"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="trade_name">{t("tradeName")}</Label>
                <Input
                  id="trade_name"
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>{t("businessType")}</Label>
                <Select
                  value={type}
                  onValueChange={(v) => setType(v as BusinessTypeOption)}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("businessTypePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {BUSINESS_TYPES.map((bt) => (
                      <SelectItem key={bt} value={bt}>
                        {typeLabels[bt]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("rolesLabel")}</Label>
                <div className="flex items-center gap-6 pt-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={buyer}
                      onCheckedChange={(c) => setBuyer(c === true)}
                    />
                    {t("roleBuyer")}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={seller}
                      onCheckedChange={(c) => setSeller(c === true)}
                    />
                    {t("roleSeller")}
                  </label>
                </div>
              </div>
            </div>

            <TabsContent value="indian" className="m-0 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="gstin">{t("gstin")}</Label>
                <Input
                  id="gstin"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="22AAAAA0000A1Z5"
                  maxLength={15}
                  className="font-mono"
                />
                <p className="text-xs text-muted-foreground">{t("gstinHint")}</p>
              </div>
            </TabsContent>

            <TabsContent value="foreign" className="m-0 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="country">{t("country")}</Label>
                  <Input
                    id="country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="United Arab Emirates"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg_no">{t("registrationNumber")}</Label>
                  <Input
                    id="reg_no"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="export_license">{t("exportLicense")}</Label>
                  <Input
                    id="export_license"
                    value={exportLicense}
                    onChange={(e) => setExportLicense(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="iec">{t("iecCounterpart")}</Label>
                  <Input
                    id="iec"
                    value={iecCounterpart}
                    onChange={(e) => setIecCounterpart(e.target.value)}
                  />
                </div>
              </div>
            </TabsContent>

            <div className="space-y-2">
              <Label htmlFor="address">{t("address")}</Label>
              <Textarea
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
              />
              <p className="text-xs text-muted-foreground">{t("addressHint")}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="city">{t("city")}</Label>
                <Input
                  id="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>{t("state")}</Label>
                {isInternational ? (
                  <Input
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder={t("statePlaceholderForeign")}
                  />
                ) : (
                  <Select value={state} onValueChange={setState}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("statePlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {INDIAN_STATES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {!isInternational && (
                <div className="space-y-2">
                  <Label htmlFor="pin">{t("pin")}</Label>
                  <Input
                    id="pin"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                    maxLength={6}
                    inputMode="numeric"
                  />
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? t("creating") : t("create")}
            </Button>
          </CardContent>
        </Card>
      </Tabs>
    </form>
  );
}
