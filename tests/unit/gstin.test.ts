import { describe, expect, it } from "vitest";
import { gstinChecksumChar, isValidGstin } from "@/lib/gst/gstin";

// Build a structurally valid GSTIN with a correct checksum for tests.
function makeGstin(first14: string): string {
  return first14 + gstinChecksumChar(first14);
}

describe("isValidGstin", () => {
  it("accepts a GSTIN with a valid checksum", () => {
    const gstin = makeGstin("07ABCDE1234F1Z");
    expect(isValidGstin(gstin)).toBe(true);
  });

  it("rejects a GSTIN with a wrong check character", () => {
    const good = makeGstin("07ABCDE1234F1Z");
    const badChar = good[14] === "A" ? "B" : "A";
    expect(isValidGstin(good.slice(0, 14) + badChar)).toBe(false);
  });

  it("rejects malformed strings", () => {
    expect(isValidGstin("")).toBe(false);
    expect(isValidGstin("1234567890")).toBe(false);
    expect(isValidGstin("07abcde1234f1zx")).toBe(false); // lowercased is normalised, but bad checksum
    expect(isValidGstin("07ABCDE1234F10Z")).toBe(false); // 'Z' not in position 14
  });

  it("rejects impossible state codes", () => {
    expect(isValidGstin(makeGstin("00ABCDE1234F1Z"))).toBe(false);
    expect(isValidGstin(makeGstin("99ABCDE1234F1Z"))).toBe(false);
  });

  it("normalises case and whitespace", () => {
    const gstin = makeGstin("27ABCDE1234F1Z");
    expect(isValidGstin(` ${gstin.toLowerCase()} `)).toBe(true);
  });
});
