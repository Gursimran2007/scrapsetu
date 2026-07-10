import { describe, expect, it } from "vitest";
import {
  containsContactDetails,
  maskContactDetails,
  MASK_PLACEHOLDER,
} from "@/lib/contact-masking";

describe("maskContactDetails", () => {
  it("masks plain 10-digit numbers", () => {
    expect(maskContactDetails("call me on 9876543210")).toBe(
      `call me on ${MASK_PLACEHOLDER}`
    );
  });

  it("masks +91 formatted numbers", () => {
    expect(maskContactDetails("whatsapp +91 98765 43210 ok")).toBe(
      `whatsapp ${MASK_PLACEHOLDER} ok`
    );
  });

  it("masks spaced-out obfuscations like '9 8 7 6 5 4 3 2 1 0'", () => {
    expect(maskContactDetails("num is 9 8 7 6 5 4 3 2 1 0")).toBe(
      `num is ${MASK_PLACEHOLDER}`
    );
  });

  it("masks dashed and dotted forms", () => {
    expect(maskContactDetails("98-76-54-32-10")).toBe(MASK_PLACEHOLDER);
    expect(maskContactDetails("98.76.54.32.10")).toBe(MASK_PLACEHOLDER);
  });

  it("masks email addresses", () => {
    expect(maskContactDetails("mail me at ramesh@metals.co.in please")).toBe(
      `mail me at ${MASK_PLACEHOLDER} please`
    );
  });

  it("leaves ordinary trade numbers alone", () => {
    expect(maskContactDetails("200 MT at 34500 per MT")).toBe(
      "200 MT at 34500 per MT"
    );
    expect(maskContactDetails("GST is 18% and truck takes 2 days")).toBe(
      "GST is 18% and truck takes 2 days"
    );
  });

  it("keeps 6-7 digit figures (prices) but masks 8+", () => {
    expect(maskContactDetails("price 8,20,000 total")).toBe("price 8,20,000 total");
    expect(maskContactDetails("ring 98765432")).toBe(`ring ${MASK_PLACEHOLDER}`);
  });

  it("flags messages that contained contacts", () => {
    expect(containsContactDetails("9876543210")).toBe(true);
    expect(containsContactDetails("clean message 200 MT")).toBe(false);
  });
});
