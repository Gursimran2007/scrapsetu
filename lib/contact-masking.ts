/**
 * §4 anti-disintermediation filter for deal-room chat: strip anything that
 * looks like a phone number (8+ digits, including spaced/dashed/dotted
 * obfuscations like "9 8 7 6 5 4 3 2 1 0") or an email address.
 */

export const MASK_PLACEHOLDER = "[hidden until deal confirmed]";

// 8+ digits allowing a separator (space, dash, dot, brackets) between each,
// with an optional leading +country marker.
const PHONE_PATTERN = /\+?(?:\d[\s\-.()/]{0,2}){7,}\d/g;

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// Digits written out with heavy separation can dodge the phone pattern if
// separators are 3+ chars; collapse candidate runs first for counting.
function digitCount(candidate: string): number {
  return (candidate.match(/\d/g) ?? []).length;
}

export function maskContactDetails(body: string): string {
  let masked = body.replace(EMAIL_PATTERN, MASK_PLACEHOLDER);
  masked = masked.replace(PHONE_PATTERN, (match) =>
    digitCount(match) >= 8 ? MASK_PLACEHOLDER : match
  );
  return masked;
}

/** True when masking changed the message (used to warn the sender). */
export function containsContactDetails(body: string): boolean {
  return maskContactDetails(body) !== body;
}
