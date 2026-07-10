import { describe, expect, it } from "vitest";
import {
  assertTransition,
  availableTransitions,
  canTransition,
  contactsVisible,
  DealTransitionError,
  isTerminal,
  TRANSITIONS,
} from "@/lib/deal-machine";
import type { ActorRole, DealState } from "@/lib/database.types";

describe("happy path (§5)", () => {
  it("drives a deal end-to-end from created to closed", () => {
    const path: [DealState, DealState, ActorRole][] = [
      ["created", "advance_pending", "system"],
      ["advance_pending", "advance_paid", "admin"],
      ["advance_paid", "pickup_scheduled", "seller"],
      ["pickup_scheduled", "in_transit", "seller"],
      ["in_transit", "delivered", "buyer"],
      ["delivered", "weighed", "buyer"],
      ["weighed", "qc_pending", "system"],
      ["qc_pending", "qc_passed", "buyer"],
      ["qc_passed", "settlement_pending", "system"],
      ["settlement_pending", "settled", "admin"],
      ["settled", "closed", "system"],
    ];
    for (const [from, to, actor] of path) {
      expect(canTransition(from, to, actor), `${from} → ${to} by ${actor}`).toBe(true);
    }
  });

  it("does not allow skipping states", () => {
    expect(canTransition("created", "advance_paid", "admin")).toBe(false);
    expect(canTransition("advance_paid", "delivered", "buyer")).toBe(false);
    expect(canTransition("qc_pending", "settled", "admin")).toBe(false);
    expect(canTransition("created", "closed", "admin")).toBe(false);
  });
});

describe("dispute branch (§5)", () => {
  it("only the buyer can raise a dispute", () => {
    expect(canTransition("qc_pending", "disputed", "buyer")).toBe(true);
    expect(canTransition("qc_pending", "disputed", "seller")).toBe(false);
    expect(canTransition("qc_pending", "disputed", "admin")).toBe(false);
  });

  it("admin resolves: renegotiate → weighed, refund, or admin_resolved → settlement", () => {
    expect(canTransition("disputed", "renegotiated", "admin")).toBe(true);
    expect(canTransition("renegotiated", "weighed", "admin")).toBe(true);
    expect(canTransition("disputed", "cancelled_refund", "admin")).toBe(true);
    expect(canTransition("disputed", "admin_resolved", "admin")).toBe(true);
    expect(canTransition("admin_resolved", "settlement_pending", "admin")).toBe(true);
  });

  it("parties cannot resolve disputes themselves", () => {
    for (const actor of ["buyer", "seller"] as const) {
      expect(canTransition("disputed", "renegotiated", actor)).toBe(false);
      expect(canTransition("disputed", "cancelled_refund", actor)).toBe(false);
      expect(canTransition("disputed", "admin_resolved", actor)).toBe(false);
    }
  });
});

describe("cancellation rules (§5)", () => {
  it("either party can cancel before advance_paid", () => {
    for (const from of ["created", "advance_pending"] as const) {
      expect(canTransition(from, "cancelled", "buyer")).toBe(true);
      expect(canTransition(from, "cancelled", "seller")).toBe(true);
    }
  });

  it("after advance_paid only admin can cancel", () => {
    const postAdvance: DealState[] = [
      "advance_paid",
      "pickup_scheduled",
      "in_transit",
      "delivered",
      "weighed",
      "qc_pending",
      "qc_passed",
      "settlement_pending",
    ];
    for (const from of postAdvance) {
      expect(canTransition(from, "cancelled", "admin"), `admin ${from}`).toBe(true);
      expect(canTransition(from, "cancelled", "buyer"), `buyer ${from}`).toBe(false);
      expect(canTransition(from, "cancelled", "seller"), `seller ${from}`).toBe(false);
    }
  });

  it("terminal states have no outgoing transitions", () => {
    for (const state of ["closed", "cancelled", "cancelled_refund"] as const) {
      expect(isTerminal(state)).toBe(true);
      expect(TRANSITIONS.some((t) => t.from === state)).toBe(false);
    }
  });
});

describe("actor permissions", () => {
  it("only admin records advance and settlement", () => {
    for (const actor of ["buyer", "seller", "system"] as const) {
      expect(canTransition("advance_pending", "advance_paid", actor)).toBe(false);
      expect(canTransition("settlement_pending", "settled", actor)).toBe(false);
    }
  });

  it("seller schedules pickup and dispatches; buyer confirms delivery and QC", () => {
    expect(canTransition("advance_paid", "pickup_scheduled", "seller")).toBe(true);
    expect(canTransition("advance_paid", "pickup_scheduled", "buyer")).toBe(false);
    expect(canTransition("pickup_scheduled", "in_transit", "seller")).toBe(true);
    expect(canTransition("in_transit", "delivered", "buyer")).toBe(true);
    expect(canTransition("in_transit", "delivered", "seller")).toBe(false);
    expect(canTransition("qc_pending", "qc_passed", "buyer")).toBe(true);
    expect(canTransition("qc_pending", "qc_passed", "seller")).toBe(false);
  });

  it("assertTransition throws typed errors with reasons", () => {
    expect(() => assertTransition("created", "closed", "admin")).toThrow(
      DealTransitionError
    );
    expect(() => assertTransition("in_transit", "delivered", "seller")).toThrow(
      /not allowed/
    );
    expect(() => assertTransition("created", "closed", "admin")).toThrow(
      /no transition/
    );
  });

  it("lists available transitions per role", () => {
    expect(availableTransitions("qc_pending", "buyer").map((t) => t.to).sort()).toEqual(
      ["disputed", "qc_passed"]
    );
    expect(availableTransitions("disputed", "admin").map((t) => t.to).sort()).toEqual(
      ["admin_resolved", "cancelled_refund", "renegotiated"]
    );
    expect(availableTransitions("settled", "seller")).toEqual([]);
  });
});

describe("required artifacts", () => {
  it("declares the §5 evidence requirements", () => {
    expect(assertTransition("delivered", "weighed", "buyer").requires).toBe(
      "weighbridge_slip"
    );
    expect(assertTransition("qc_pending", "qc_passed", "buyer").requires).toBe(
      "qc_checklist"
    );
    expect(assertTransition("qc_pending", "disputed", "buyer").requires).toBe(
      "dispute_reason"
    );
    expect(
      assertTransition("advance_pending", "advance_paid", "admin").requires
    ).toBe("payment_record");
    expect(
      assertTransition("settlement_pending", "settled", "admin").requires
    ).toBe("settlement_record");
  });
});

describe("contact masking threshold (§4)", () => {
  it("hides contacts before advance_paid, shows after", () => {
    expect(contactsVisible("created")).toBe(false);
    expect(contactsVisible("advance_pending")).toBe(false);
    expect(contactsVisible("advance_paid")).toBe(true);
    expect(contactsVisible("qc_pending")).toBe(true);
    expect(contactsVisible("closed")).toBe(true);
    expect(contactsVisible("cancelled")).toBe(false);
  });
});
