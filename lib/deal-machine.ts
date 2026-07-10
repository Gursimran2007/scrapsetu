import type { ActorRole, DealState } from "@/lib/database.types";

/**
 * §5 deal state machine — single source of truth.
 *
 * created → advance_pending → advance_paid → pickup_scheduled → in_transit
 *        → delivered → weighed → qc_pending → (qc_passed | disputed)
 * qc_passed → settlement_pending → settled → closed
 * disputed → (renegotiated → weighed) | cancelled_refund
 *          | (admin_resolved → settlement_pending)
 * Any state before advance_paid → cancelled (by either party)
 * After advance_paid → only admin can cancel
 */

/** Artifact a transition needs; enforced by the server actions. */
export type TransitionRequirement =
  | "virtual_account"
  | "payment_record"
  | "pickup_date"
  | "weighbridge_slip"
  | "qc_checklist"
  | "dispute_reason"
  | "resolution"
  | "settlement_record";

export interface TransitionDef {
  from: DealState;
  to: DealState;
  /** Roles allowed to perform this transition. */
  actors: readonly ActorRole[];
  requires?: TransitionRequirement;
}

export const TERMINAL_STATES: readonly DealState[] = [
  "closed",
  "cancelled",
  "cancelled_refund",
];

/** States strictly before advance_paid — either party may cancel here. */
const PRE_ADVANCE_STATES: readonly DealState[] = ["created", "advance_pending"];

/** Non-terminal states after advance_paid — only admin may cancel. */
const ADMIN_CANCELLABLE_STATES: readonly DealState[] = [
  "advance_paid",
  "pickup_scheduled",
  "in_transit",
  "delivered",
  "weighed",
  "qc_pending",
  "qc_passed",
  "renegotiated",
  "admin_resolved",
  "settlement_pending",
];

export const TRANSITIONS: readonly TransitionDef[] = [
  { from: "created", to: "advance_pending", actors: ["system", "admin"], requires: "virtual_account" },
  { from: "advance_pending", to: "advance_paid", actors: ["admin"], requires: "payment_record" },
  { from: "advance_paid", to: "pickup_scheduled", actors: ["seller", "admin"], requires: "pickup_date" },
  { from: "pickup_scheduled", to: "in_transit", actors: ["seller", "admin"] },
  { from: "in_transit", to: "delivered", actors: ["buyer", "admin"] },
  { from: "delivered", to: "weighed", actors: ["buyer", "admin"], requires: "weighbridge_slip" },
  { from: "weighed", to: "qc_pending", actors: ["system", "admin"] },
  { from: "qc_pending", to: "qc_passed", actors: ["buyer", "admin"], requires: "qc_checklist" },
  { from: "qc_pending", to: "disputed", actors: ["buyer"], requires: "dispute_reason" },
  { from: "qc_passed", to: "settlement_pending", actors: ["system", "admin"] },
  { from: "disputed", to: "renegotiated", actors: ["admin"] },
  { from: "renegotiated", to: "weighed", actors: ["admin"], requires: "weighbridge_slip" },
  { from: "disputed", to: "cancelled_refund", actors: ["admin"] },
  { from: "disputed", to: "admin_resolved", actors: ["admin"], requires: "resolution" },
  { from: "admin_resolved", to: "settlement_pending", actors: ["system", "admin"] },
  { from: "settlement_pending", to: "settled", actors: ["admin"], requires: "settlement_record" },
  { from: "settled", to: "closed", actors: ["system", "admin"] },
  ...PRE_ADVANCE_STATES.map(
    (from): TransitionDef => ({
      from,
      to: "cancelled",
      actors: ["buyer", "seller", "admin"],
    })
  ),
  ...ADMIN_CANCELLABLE_STATES.map(
    (from): TransitionDef => ({ from, to: "cancelled", actors: ["admin"] })
  ),
];

export function isTerminal(state: DealState): boolean {
  return TERMINAL_STATES.includes(state);
}

export function findTransition(
  from: DealState,
  to: DealState
): TransitionDef | undefined {
  return TRANSITIONS.find((t) => t.from === from && t.to === to);
}

export function canTransition(
  from: DealState,
  to: DealState,
  actor: ActorRole
): boolean {
  const transition = findTransition(from, to);
  return Boolean(transition?.actors.includes(actor));
}

/** All states `actor` can move a deal in `from` into. */
export function availableTransitions(
  from: DealState,
  actor: ActorRole
): TransitionDef[] {
  return TRANSITIONS.filter(
    (t) => t.from === from && t.actors.includes(actor)
  );
}

export class DealTransitionError extends Error {
  constructor(from: DealState, to: DealState, actor: ActorRole) {
    super(
      findTransition(from, to)
        ? `${actor} is not allowed to move a deal from '${from}' to '${to}'`
        : `There is no transition from '${from}' to '${to}'`
    );
    this.name = "DealTransitionError";
  }
}

export function assertTransition(
  from: DealState,
  to: DealState,
  actor: ActorRole
): TransitionDef {
  const transition = findTransition(from, to);
  if (!transition || !transition.actors.includes(actor)) {
    throw new DealTransitionError(from, to, actor);
  }
  return transition;
}

/** §4: contact details unmask at advance_paid and beyond (not cancelled). */
export function contactsVisible(state: DealState): boolean {
  const ordered: DealState[] = [
    "advance_paid",
    "pickup_scheduled",
    "in_transit",
    "delivered",
    "weighed",
    "qc_pending",
    "qc_passed",
    "disputed",
    "renegotiated",
    "admin_resolved",
    "settlement_pending",
    "settled",
    "closed",
  ];
  return ordered.includes(state);
}
