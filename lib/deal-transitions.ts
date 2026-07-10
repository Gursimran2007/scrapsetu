import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertTransition, DealTransitionError } from "@/lib/deal-machine";
import { notify } from "@/lib/notifications/notify";
import { dealRef } from "@/lib/deal-ref";
import type { TemplateKey } from "@/lib/notifications/templates";
import type {
  ActorRole,
  DealState,
  Json,
  Tables,
  TablesUpdate,
} from "@/lib/database.types";
import type { Locale } from "@/lib/locale";

export interface TransitionActor {
  userId: string | null;
  role: ActorRole;
}

interface PerformTransitionArgs {
  dealId: string;
  to: DealState;
  actor: TransitionActor;
  note?: string;
  metadata?: Record<string, Json | undefined>;
  /** Extra deal columns to set atomically with the state change. */
  dealUpdate?: TablesUpdate<"deals">;
  /** §8 notification fan-out: template + extra payload per recipient side. */
  notifyParties?: {
    templateKey: TemplateKey;
    payload?: Record<string, Json | undefined>;
    to: ("buyer" | "seller")[];
  };
}

export interface TransitionResult {
  deal?: Tables<"deals">;
  error?: string;
}

async function partyRecipient(
  businessId: string
): Promise<{ userId: string; locale: Locale } | null> {
  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("owner_user_id")
    .eq("id", businessId)
    .single();
  if (!business) return null;
  const { data } = await admin.auth.admin.getUserById(business.owner_user_id);
  return {
    userId: business.owner_user_id,
    locale: data.user?.user_metadata?.locale === "hi" ? "hi" : "en",
  };
}

/**
 * The only write-path for deal state (§5): validates the transition against
 * the machine (including actor permissions), applies the update guarded by
 * the expected current state (no lost updates), records the audit event and
 * fans out notifications.
 */
export async function performTransition(
  args: PerformTransitionArgs
): Promise<TransitionResult> {
  const admin = createAdminClient();

  const { data: deal } = await admin
    .from("deals")
    .select("*")
    .eq("id", args.dealId)
    .maybeSingle();
  if (!deal) return { error: "Deal not found." };

  try {
    assertTransition(deal.state, args.to, args.actor.role);
  } catch (error) {
    if (error instanceof DealTransitionError) return { error: error.message };
    throw error;
  }

  const { data: updated, error: updateError } = await admin
    .from("deals")
    .update({ ...args.dealUpdate, state: args.to })
    .eq("id", deal.id)
    .eq("state", deal.state) // optimistic guard against concurrent moves
    .select("*")
    .maybeSingle();
  if (updateError) return { error: updateError.message };
  if (!updated) {
    return { error: "The deal changed state meanwhile. Reload and retry." };
  }

  const { error: eventError } = await admin.from("deal_events").insert({
    deal_id: deal.id,
    from_state: deal.state,
    to_state: args.to,
    actor_id: args.actor.userId,
    actor_role: args.actor.role,
    note: args.note ?? null,
    metadata: (args.metadata ?? {}) as Json,
  });
  if (eventError) {
    console.error(`[deal-transitions] event insert failed: ${eventError.message}`);
  }

  if (args.notifyParties) {
    const targets: string[] = [];
    if (args.notifyParties.to.includes("buyer")) targets.push(updated.buyer_business_id);
    if (args.notifyParties.to.includes("seller")) targets.push(updated.seller_business_id);
    for (const businessId of targets) {
      const recipient = await partyRecipient(businessId);
      if (!recipient) continue;
      await notify({
        recipient: { userId: recipient.userId },
        templateKey: args.notifyParties.templateKey,
        payload: {
          dealId: updated.id,
          dealRef: dealRef(updated.id),
          ...args.notifyParties.payload,
        },
        locale: recipient.locale,
      });
    }
  }

  return { deal: updated };
}

/** Resolve the §5 actor role of the signed-in user for a deal. */
export function actorRoleForDeal(
  deal: Pick<Tables<"deals">, "buyer_business_id" | "seller_business_id">,
  businessId: string | null,
  isAdmin: boolean
): ActorRole | null {
  if (isAdmin) return "admin";
  if (businessId === deal.buyer_business_id) return "buyer";
  if (businessId === deal.seller_business_id) return "seller";
  return null;
}
