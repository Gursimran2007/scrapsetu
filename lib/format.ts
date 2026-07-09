import type { MaterialUnit } from "@/lib/database.types";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const INR_FORMATTER_DECIMALS = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹12,50,000 — Indian lakh/crore digit grouping. */
export function formatInr(amount: number, opts?: { decimals?: boolean }): string {
  return opts?.decimals
    ? INR_FORMATTER_DECIMALS.format(amount)
    : INR_FORMATTER.format(amount);
}

/** Compact business-speak: ₹12.5 L, ₹1.2 Cr. */
export function formatInrCompact(amount: number): string {
  const abs = Math.abs(amount);
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  if (abs >= 1_00_00_000) {
    return `₹${trim(amount / 1_00_00_000)} Cr`;
  }
  if (abs >= 1_00_000) {
    return `₹${trim(amount / 1_00_000)} L`;
  }
  return INR_FORMATTER.format(amount);
}

export function formatQty(quantity: number, unit: MaterialUnit): string {
  const qty = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(quantity);
  return `${qty} ${unit}`;
}

export function formatPricePerUnit(price: number, unit: MaterialUnit): string {
  return `${formatInr(price)}/${unit}`;
}

const IST = "Asia/Kolkata";

/** 8 Jul 2026 — date in IST. */
export function formatDateIst(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: IST,
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

/** 8 Jul 2026, 5:42 pm — datetime in IST. */
export function formatDateTimeIst(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: IST,
  }).format(typeof iso === "string" ? new Date(iso) : iso);
}

/** "3h ago" / "2d ago" relative timestamps for feeds. */
export function formatRelative(iso: string | Date): string {
  const then = typeof iso === "string" ? new Date(iso).getTime() : iso.getTime();
  const diffMs = Date.now() - then;
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDateIst(new Date(then));
}
