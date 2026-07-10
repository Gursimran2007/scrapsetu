"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  createListingAction,
  updateListingAction,
} from "@/app/actions/listings";
import { listingSchema } from "@/lib/schemas/listing";
import { ADVANCE_PCT_OPTIONS, INDIAN_STATES } from "@/lib/constants";
import { PhotoUploader } from "@/components/listings/photo-uploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CategoryWithGrades } from "@/lib/taxonomy";
import type { Tables } from "@/lib/database.types";

interface ListingFormProps {
  businessId: string;
  isInternational: boolean;
  defaultCity: string;
  defaultState: string;
  taxonomy: CategoryWithGrades[];
  listing?: Tables<"listings">;
}

export function ListingForm({
  businessId,
  isInternational,
  defaultCity,
  defaultState,
  taxonomy,
  listing,
}: ListingFormProps) {
  const t = useTranslations("listings");
  const [isPending, startTransition] = useTransition();

  const [gradeId, setGradeId] = useState(listing?.grade_id ?? "");
  const [quantity, setQuantity] = useState(
    listing ? String(listing.quantity) : ""
  );
  const [price, setPrice] = useState(
    listing?.price_expectation ? String(listing.price_expectation) : ""
  );
  const [negotiable, setNegotiable] = useState(listing?.is_negotiable ?? true);
  const [city, setCity] = useState(listing?.city ?? defaultCity);
  const [state, setState] = useState(listing?.state ?? defaultState);
  const [address, setAddress] = useState(listing?.address ?? "");
  const [availableFrom, setAvailableFrom] = useState(
    listing?.available_from ?? ""
  );
  const [availableUntil, setAvailableUntil] = useState(
    listing?.available_until ?? ""
  );
  const [loading, setLoading] = useState<"seller" | "buyer" | "negotiable">(
    listing?.loading_responsibility ?? "negotiable"
  );
  const [advancePct, setAdvancePct] = useState(
    String(listing?.payment_terms_pref.advance_pct ?? 30)
  );
  const [description, setDescription] = useState(listing?.description ?? "");
  const [isImport, setIsImport] = useState(listing?.is_import ?? false);
  const [originCountry, setOriginCountry] = useState(
    listing?.origin_country ?? ""
  );
  const [incoterm, setIncoterm] = useState<"FOB" | "CIF" | "CFR" | "">(
    listing?.incoterm ?? ""
  );
  const [photos, setPhotos] = useState<string[]>(listing?.photos ?? []);

  const selectedGrade = taxonomy
    .flatMap((c) => c.grades)
    .find((g) => g.id === gradeId);
  const unit = selectedGrade?.unit ?? "MT";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      grade_id: gradeId,
      quantity,
      unit,
      price_expectation: price === "" ? undefined : price,
      is_negotiable: negotiable,
      city,
      state,
      address,
      available_from: availableFrom,
      available_until: availableUntil,
      loading_responsibility: loading,
      advance_pct: advancePct,
      description,
      is_import: isImport,
      origin_country: originCountry,
      incoterm: incoterm === "" ? undefined : incoterm,
      photos,
    };
    const parsed = listingSchema.safeParse(input);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    startTransition(async () => {
      const result = listing
        ? await updateListingAction({ id: listing.id, data: parsed.data })
        : await createListingAction(parsed.data);
      if (result?.error) toast.error(result.error);
    });
  }

  return (
    <form onSubmit={submit}>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label>{t("grade")}</Label>
            <Select value={gradeId} onValueChange={setGradeId}>
              <SelectTrigger>
                <SelectValue placeholder={t("gradePlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {taxonomy.map((category) => (
                  <SelectGroup key={category.id}>
                    <SelectLabel>{category.name}</SelectLabel>
                    {category.grades.map((grade) => (
                      <SelectItem key={grade.id} value={grade.id}>
                        {grade.name}
                        {grade.isri_code ? ` · ${grade.isri_code}` : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="quantity">
                {t("quantity")} ({unit})
              </Label>
              <Input
                id="quantity"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                inputMode="decimal"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">
                {t("priceExpectation")} (₹/{unit})
              </Label>
              <Input
                id="price"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                inputMode="decimal"
                placeholder={t("optional")}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("negotiable")}</Label>
              <label className="flex items-center gap-2 pt-2 text-sm">
                <Checkbox
                  checked={negotiable}
                  onCheckedChange={(c) => setNegotiable(c === true)}
                />
                {t("negotiableHint")}
              </label>
            </div>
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
                <Input value={state} onChange={(e) => setState(e.target.value)} />
              ) : (
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger>
                    <SelectValue />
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
            <div className="space-y-2">
              <Label htmlFor="address">{t("exactAddress")}</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t("maskedHint")}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="from">{t("availableFrom")}</Label>
              <Input
                id="from"
                type="date"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="until">{t("availableUntil")}</Label>
              <Input
                id="until"
                type="date"
                value={availableUntil}
                onChange={(e) => setAvailableUntil(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{t("loading")}</Label>
              <Select
                value={loading}
                onValueChange={(v) =>
                  setLoading(v as "seller" | "buyer" | "negotiable")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="seller">{t("loadingSeller")}</SelectItem>
                  <SelectItem value="buyer">{t("loadingBuyer")}</SelectItem>
                  <SelectItem value="negotiable">
                    {t("loadingNegotiable")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("advancePct")}</Label>
              <Select value={advancePct} onValueChange={setAdvancePct}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADVANCE_PCT_OPTIONS.map((pct) => (
                    <SelectItem key={pct} value={String(pct)}>
                      {pct === 0 ? t("againstDelivery") : `${pct}%`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {isInternational && (
            <div className="space-y-4 rounded-lg border p-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={isImport}
                  onCheckedChange={(c) => setIsImport(c === true)}
                />
                {t("importListing")}
              </label>
              {isImport && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="origin">{t("originCountry")}</Label>
                    <Input
                      id="origin"
                      value={originCountry}
                      onChange={(e) => setOriginCountry(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("incoterm")}</Label>
                    <Select
                      value={incoterm}
                      onValueChange={(v) => setIncoterm(v as "FOB" | "CIF" | "CFR")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="FOB / CIF / CFR" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FOB">FOB</SelectItem>
                        <SelectItem value="CIF">CIF</SelectItem>
                        <SelectItem value="CFR">CFR</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="description">{t("description")}</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>{t("photos")}</Label>
            <PhotoUploader
              businessId={businessId}
              photos={photos}
              onChange={setPhotos}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending
              ? t("saving")
              : listing
                ? t("saveListing")
                : t("createListing")}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
