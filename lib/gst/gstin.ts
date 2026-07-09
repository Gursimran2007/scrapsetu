/**
 * GSTIN format: 2-digit state code, 10-char PAN, entity number (1-9A-Z),
 * literal 'Z', and a mod-36 check character.
 */
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Mod-36 checksum with alternating 1/2 weights (official GSTN algorithm). */
export function gstinChecksumChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < first14.length; i++) {
    const value = ALPHABET.indexOf(first14[i]);
    const factor = i % 2 === 0 ? 1 : 2;
    const product = value * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  return ALPHABET[(36 - (sum % 36)) % 36];
}

export function isValidGstin(gstin: string): boolean {
  const value = gstin.toUpperCase().trim();
  if (!GSTIN_REGEX.test(value)) return false;
  const stateCode = Number(value.slice(0, 2));
  if (stateCode < 1 || stateCode > 38) return false;
  return gstinChecksumChar(value.slice(0, 14)) === value[14];
}

/** GST state code → state, for cross-checking the profile state. */
export function gstinStateCode(gstin: string): number {
  return Number(gstin.slice(0, 2));
}
