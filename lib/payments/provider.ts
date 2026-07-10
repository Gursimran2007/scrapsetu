import "server-only";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dealRef } from "@/lib/deal-ref";
import type { PaymentDirection } from "@/lib/database.types";

export interface VirtualAccount {
  ref: string;
  instructions: string;
}

export interface RecordPaymentArgs {
  dealId: string;
  direction: PaymentDirection;
  amount: number;
  method?: string;
  reference?: string;
  recordedBy: string;
}

export interface PaymentProvider {
  createVirtualAccount(dealId: string): Promise<VirtualAccount>;
  recordInbound(args: RecordPaymentArgs): Promise<void>;
  recordOutbound(args: RecordPaymentArgs): Promise<void>;
}

/**
 * MVP "recorded escrow" (§ tech stack): the deal desk collects into the
 * company account and this provider records movements against the deal's
 * virtual account reference. No live processing.
 */
class ManualEscrowProvider implements PaymentProvider {
  async createVirtualAccount(dealId: string): Promise<VirtualAccount> {
    const ref = `SSVA-${dealId.slice(0, 8).toUpperCase()}`;
    return {
      ref,
      instructions: `Transfer to ScrapSetu escrow a/c quoting reference ${ref} (deal ${dealRef(dealId)}). The deal desk confirms receipt within one business day.`,
    };
  }

  private async record(args: RecordPaymentArgs): Promise<void> {
    const admin = createAdminClient();
    const { error } = await admin.from("payments").insert({
      deal_id: args.dealId,
      direction: args.direction,
      amount: args.amount,
      method: args.method ?? null,
      reference: args.reference ?? null,
      recorded_by: args.recordedBy,
    });
    if (error) throw new Error(`payment record failed: ${error.message}`);
  }

  async recordInbound(args: RecordPaymentArgs): Promise<void> {
    await this.record(args);
  }

  async recordOutbound(args: RecordPaymentArgs): Promise<void> {
    await this.record(args);
  }
}

/**
 * Production stub — Razorpay Smart Collect virtual accounts + RazorpayX
 * payouts. Setup: create API keys, enable Smart Collect, set
 * PAYMENT_PROVIDER=razorpay + RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET, then
 * implement createVirtualAccount via POST /v1/virtual_accounts and payouts
 * via RazorpayX. Webhooks should call recordInbound on va.credited.
 */
class RazorpayProvider implements PaymentProvider {
  async createVirtualAccount(): Promise<VirtualAccount> {
    throw new Error(
      "RazorpayProvider is a stub. Implement lib/payments/provider.ts against Razorpay Smart Collect."
    );
  }
  async recordInbound(): Promise<void> {
    throw new Error("RazorpayProvider is a stub (webhook-driven in production).");
  }
  async recordOutbound(): Promise<void> {
    throw new Error("RazorpayProvider is a stub. Implement RazorpayX payouts.");
  }
}

export function getPaymentProvider(): PaymentProvider {
  return serverEnv.PAYMENT_PROVIDER === "razorpay"
    ? new RazorpayProvider()
    : new ManualEscrowProvider();
}
