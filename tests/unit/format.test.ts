import { describe, expect, it } from "vitest";
import {
  formatInr,
  formatInrCompact,
  formatPricePerUnit,
  formatQty,
} from "@/lib/format";

describe("formatInr", () => {
  it("groups digits in lakh/crore notation", () => {
    expect(formatInr(1250000)).toBe("₹12,50,000");
    expect(formatInr(34000)).toBe("₹34,000");
    expect(formatInr(120000000)).toBe("₹12,00,00,000");
  });

  it("supports paise when asked", () => {
    expect(formatInr(999.5, { decimals: true })).toBe("₹999.50");
  });
});

describe("formatInrCompact", () => {
  it("uses lakh and crore units", () => {
    expect(formatInrCompact(1250000)).toBe("₹12.5 L");
    expect(formatInrCompact(35000000)).toBe("₹3.5 Cr");
    expect(formatInrCompact(82000)).toBe("₹82,000");
  });
});

describe("quantity and price formatting", () => {
  it("formats quantity with unit", () => {
    expect(formatQty(200, "MT")).toBe("200 MT");
    expect(formatQty(1500.5, "KG")).toBe("1,500.5 KG");
  });

  it("formats price per unit", () => {
    expect(formatPricePerUnit(34000, "MT")).toBe("₹34,000/MT");
  });
});
