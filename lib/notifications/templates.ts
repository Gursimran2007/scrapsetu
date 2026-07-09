import type { Locale } from "@/lib/locale";

/** §8 notification events. Every key has EN + HI strings. */
export const TEMPLATE_KEYS = [
  "kyc_approved",
  "kyc_rejected",
  "new_rfq_match",
  "new_listing_match",
  "quote_received",
  "quote_countered",
  "quote_accepted",
  "advance_recorded",
  "pickup_scheduled",
  "weight_recorded",
  "qc_result",
  "dispute_raised",
  "dispute_resolved",
  "settlement_done",
  "listing_expiring",
  "rating_request",
] as const;

export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

type Payload = Record<string, unknown>;

const str = (payload: Payload, key: string): string => {
  const value = payload[key];
  return value === undefined || value === null ? "—" : String(value);
};

const TEMPLATES: Record<TemplateKey, Record<Locale, (p: Payload) => string>> = {
  kyc_approved: {
    en: () =>
      "Your ScrapSetu KYC is approved. You can now quote, accept quotes and transact.",
    hi: () =>
      "आपका स्क्रैपसेतु KYC स्वीकृत हो गया है। अब आप कोटेशन भेज सकते हैं, स्वीकार कर सकते हैं और सौदे कर सकते हैं।",
  },
  kyc_rejected: {
    en: (p) => `Your ScrapSetu KYC was rejected. Reason: ${str(p, "reason")}. Update your profile and documents to reapply.`,
    hi: (p) => `आपका स्क्रैपसेतु KYC अस्वीकृत हुआ। कारण: ${str(p, "reason")}। कृपया प्रोफ़ाइल और दस्तावेज़ अपडेट करके दोबारा आवेदन करें।`,
  },
  new_rfq_match: {
    en: (p) => `New buyer requirement: ${str(p, "quantity")} of ${str(p, "grade")} needed in ${str(p, "location")}. Quote now on ScrapSetu.`,
    hi: (p) => `नई खरीद माँग: ${str(p, "location")} में ${str(p, "grade")} की ${str(p, "quantity")} चाहिए। अभी स्क्रैपसेतु पर कोटेशन भेजें।`,
  },
  new_listing_match: {
    en: (p) => `New supply listed: ${str(p, "quantity")} of ${str(p, "grade")} in ${str(p, "location")}. Request a quote on ScrapSetu.`,
    hi: (p) => `नया माल उपलब्ध: ${str(p, "location")} में ${str(p, "grade")} की ${str(p, "quantity")}। स्क्रैपसेतु पर कोटेशन माँगें।`,
  },
  quote_received: {
    en: (p) => `You received a quote: ${str(p, "price")} for ${str(p, "quantity")} of ${str(p, "grade")}.`,
    hi: (p) => `आपको कोटेशन मिला: ${str(p, "grade")} की ${str(p, "quantity")} के लिए ${str(p, "price")}।`,
  },
  quote_countered: {
    en: (p) => `Counter-offer received: ${str(p, "price")} for ${str(p, "quantity")} of ${str(p, "grade")}.`,
    hi: (p) => `काउंटर-ऑफ़र मिला: ${str(p, "grade")} की ${str(p, "quantity")} के लिए ${str(p, "price")}।`,
  },
  quote_accepted: {
    en: (p) => `Your quote was accepted. Deal ${str(p, "dealRef")} is created — see next steps in the deal room.`,
    hi: (p) => `आपका कोटेशन स्वीकार हुआ। सौदा ${str(p, "dealRef")} बन गया है — अगले कदम डील रूम में देखें।`,
  },
  advance_recorded: {
    en: (p) => `Advance of ${str(p, "amount")} recorded for deal ${str(p, "dealRef")}. Contact details are now visible.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} के लिए ${str(p, "amount")} का एडवांस दर्ज हुआ। संपर्क विवरण अब दिख रहे हैं।`,
  },
  pickup_scheduled: {
    en: (p) => `Pickup scheduled for deal ${str(p, "dealRef")} on ${str(p, "date")}.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} की पिकअप ${str(p, "date")} को तय हुई।`,
  },
  weight_recorded: {
    en: (p) => `Weighbridge weight recorded for deal ${str(p, "dealRef")}: ${str(p, "weight")}.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} का धर्मकांटा वज़न दर्ज हुआ: ${str(p, "weight")}।`,
  },
  qc_result: {
    en: (p) => `Quality check for deal ${str(p, "dealRef")}: ${str(p, "result")}.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} की गुणवत्ता जाँच: ${str(p, "result")}।`,
  },
  dispute_raised: {
    en: (p) => `A dispute was raised on deal ${str(p, "dealRef")}. Settlement is frozen until resolution.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} पर विवाद दर्ज हुआ। समाधान तक भुगतान रोक दिया गया है।`,
  },
  dispute_resolved: {
    en: (p) => `The dispute on deal ${str(p, "dealRef")} is resolved: ${str(p, "resolution")}.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} का विवाद सुलझ गया: ${str(p, "resolution")}।`,
  },
  settlement_done: {
    en: (p) => `Deal ${str(p, "dealRef")} is settled. Net payout: ${str(p, "amount")}.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} का निपटान हो गया। शुद्ध भुगतान: ${str(p, "amount")}।`,
  },
  listing_expiring: {
    en: (p) => `Your listing for ${str(p, "grade")} expires on ${str(p, "date")}. Renew it to stay visible.`,
    hi: (p) => `आपकी ${str(p, "grade")} लिस्टिंग ${str(p, "date")} को समाप्त हो रही है। दिखते रहने के लिए नवीनीकृत करें।`,
  },
  rating_request: {
    en: (p) => `Deal ${str(p, "dealRef")} is closed. Rate your trading partner on ScrapSetu.`,
    hi: (p) => `सौदा ${str(p, "dealRef")} पूरा हुआ। स्क्रैपसेतु पर अपने व्यापार साझेदार को रेटिंग दें।`,
  },
};

export function renderTemplate(
  key: TemplateKey,
  payload: Record<string, unknown>,
  locale: Locale
): string {
  return TEMPLATES[key][locale](payload);
}
