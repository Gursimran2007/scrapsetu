import type { DealAmounts } from "@/lib/database.types";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Deal financials (§5 `settled`): gross, advance due (from accepted payment
 * terms), commission (configurable rate, default 3%) and net to seller.
 */
export function computeDealAmounts(args: {
  pricePerUnit: number;
  quantity: number;
  advancePct: number;
  commissionRate: number;
  advanceReceived?: number;
}): DealAmounts {
  const gross = round2(args.pricePerUnit * args.quantity);
  const advanceDue = round2((gross * args.advancePct) / 100);
  const advanceReceived = round2(args.advanceReceived ?? 0);
  const commission = round2(gross * args.commissionRate);
  return {
    gross,
    advance_due: advanceDue,
    advance_received: advanceReceived,
    balance_due: round2(gross - advanceReceived),
    commission,
    net_to_seller: round2(gross - commission),
  };
}

/**
 * §5 `weighed`: when actual weight differs from agreed, all amounts are
 * recalculated off the actual weight; revised_gross records the change.
 */
export function reviseAmountsForWeight(args: {
  pricePerUnit: number;
  actualWeight: number;
  advancePct: number;
  commissionRate: number;
  advanceReceived: number;
}): DealAmounts {
  const revised = computeDealAmounts({
    pricePerUnit: args.pricePerUnit,
    quantity: args.actualWeight,
    advancePct: args.advancePct,
    commissionRate: args.commissionRate,
    advanceReceived: args.advanceReceived,
  });
  return { ...revised, revised_gross: revised.gross };
}

/** §5 weight tolerance check — returns true when |actual − agreed| > tol. */
export function isWeightVarianceExceeded(
  agreedQty: number,
  actualWeight: number,
  tolerance: number
): boolean {
  if (agreedQty <= 0) return true;
  return Math.abs(actualWeight - agreedQty) / agreedQty > tolerance;
}
