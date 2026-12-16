import { apiRequest } from "../client";
import { z } from "zod";
import { ApiError } from "../response";
import { assertCapabilityLive } from "@/config/capabilities";
import { type BpjsEligibilityDto, type ServerPaymentContext } from "@/types/api";
import { requireContextValue, requireServerPaymentContext } from "./context";

const BPJS_ELIGIBILITY_ACCEPTED: BpjsEligibilityDto = Object.freeze({
  accepted: true,
  eligibility: "UNKNOWN",
});

export function parseBpjsEligibility(value: unknown, context: ServerPaymentContext): BpjsEligibilityDto {
  if (value == null) return BPJS_ELIGIBILITY_ACCEPTED;
  const order = z.object({
    id: z.literal(context.billingOrderId),
    consultationId: z.literal(context.consultationId),
    payerType: z.literal("BPJS"),
    claimStatus: z.string(),
  }).safeParse(value);
  if (!order.success) throw new ApiError("Status BPJS belum dapat dikonfirmasi.", 502);
  return order.data.claimStatus === "ELIGIBLE"
    ? { accepted: true, eligibility: "ELIGIBLE" }
    : BPJS_ELIGIBILITY_ACCEPTED;
}

export const bpjs = {
  /**
   * Request BPJS eligibility. A 201 no-content response is not an eligibility
   * result; callers must keep the benefit state unknown.
   */
  async checkBpjsEligibility(
    context: ServerPaymentContext,
    memberNumber: string,
  ): Promise<BpjsEligibilityDto> {
    assertCapabilityLive("bpjsEligibility");
    const validatedContext = requireServerPaymentContext(context);
    const normalizedMemberNumber = requireContextValue(
      memberNumber,
      "memberNumber",
    );
    const payload = {
      memberNumber: normalizedMemberNumber,
    };

    return apiRequest<BpjsEligibilityDto>(
      `/billing-orders/${encodeURIComponent(validatedContext.billingOrderId)}/bpjs/eligibility`,
      {
        method: "POST",
        body: JSON.stringify(payload),
        allowEmpty: true,
        adapter: value => parseBpjsEligibility(value, validatedContext),
      },
    );

  },

  /**
   * Cek langsung kelayakan peserta BPJS via Bridging Core
   */
  async bridgeBpjsEligibility(memberNumber: string): Promise<any> {
    const normalized = requireContextValue(memberNumber, "memberNumber");
    return apiRequest<any>("/bpjs/bridging/eligibility", {
      method: "POST",
      body: JSON.stringify({ memberNumber: normalized }),
      adapter: (v) => v,
    });
  },

  /**
   * Ambil rujukan faskes BPJS berdasarkan nomor rujukan
   */
  async getBpjsReferral(
    referralNumber: string,
    signal?: AbortSignal,
  ): Promise<any> {
    const normalized = requireContextValue(referralNumber, "referralNumber");
    return apiRequest<any>(
      `/bpjs/bridging/referrals/${encodeURIComponent(normalized)}`,
      { signal, adapter: (v) => v },
    );
  },

  /**
   * Submit klaim BPJS untuk billing order
   */
  async submitBillingOrderBpjs(
    billingOrderId: string,
    payload: Record<string, unknown>,
  ): Promise<any> {
    const id = requireContextValue(billingOrderId, "billingOrderId");
    return apiRequest<any>(
      `/billing-orders/${encodeURIComponent(id)}/bpjs/submit`,
      {
        method: "POST",
        body: JSON.stringify(payload),
        adapter: (v) => v,
      },
    );
  },
};
