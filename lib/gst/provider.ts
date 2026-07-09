import "server-only";
import { serverEnv } from "@/lib/env.server";
import { isValidGstin } from "@/lib/gst/gstin";

export interface GstVerificationResult {
  valid: boolean;
  legalName?: string;
  state?: string;
}

export interface GstVerificationProvider {
  verify(gstin: string): Promise<GstVerificationResult>;
}

/**
 * Dev provider: regex + checksum validation only. A structurally valid GSTIN
 * passes and the business proceeds to `pending_review` for manual KYC.
 */
class FormatCheckProvider implements GstVerificationProvider {
  async verify(gstin: string): Promise<GstVerificationResult> {
    return { valid: isValidGstin(gstin) };
  }
}

/**
 * Production stub — wire a GST API provider (e.g. Sandbox.co.in, ClearTax,
 * MasterGST). Set GST_VERIFICATION_PROVIDER=api and GST_API_KEY, then
 * implement the fetch below. Expected to return the registered legal name and
 * state so admins can cross-check the profile during KYC review.
 */
class GstApiProvider implements GstVerificationProvider {
  async verify(gstin: string): Promise<GstVerificationResult> {
    if (!isValidGstin(gstin)) return { valid: false };
    throw new Error(
      "GstApiProvider is not configured. Implement lib/gst/provider.ts GstApiProvider.verify() against your GST API vendor and set GST_API_KEY."
    );
  }
}

export function getGstVerificationProvider(): GstVerificationProvider {
  return serverEnv.GST_VERIFICATION_PROVIDER === "api"
    ? new GstApiProvider()
    : new FormatCheckProvider();
}
