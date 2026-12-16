import { parseInvoice } from "./invoice";
import { apiRequest } from "../client";
import { assertCapabilityLive } from "@/config/capabilities";
import {
  type CreatePaymentDto,
  type CreatePaymentInput,
  type PaymentResponseDto,
} from "@/types/api";
import { invalidateCachedBillingOrderByOrderId } from "./billing";
import { requireContextValue, requireServerPaymentContext } from "./context";
import { parsePaymentResponse, isPaymentSettled } from "./response";
import { toPaymentInstructionChannelCode } from "./channels";

export const transactions = {
  /**
   * Fetch current status of an existing payment from backend.
   */
  async getPaymentStatus(
    paymentId: string,
    contextId: string,
    signal?: AbortSignal,
  ): Promise<PaymentResponseDto> {
    assertCapabilityLive("payment");
    const normalizedPaymentId = requireContextValue(paymentId, "paymentId");
    const payment = await apiRequest<PaymentResponseDto>(
      `/payments/${encodeURIComponent(normalizedPaymentId)}`,
      {
        method: "GET",
        signal,
        adapter: value => parsePaymentResponse(value, contextId, normalizedPaymentId),
      },
    );
    if (isPaymentSettled(payment, contextId)) {
      invalidateCachedBillingOrderByOrderId(contextId);
    }
    return payment;
  },

  /**
   * Request backend to actively synchronize payment status with Duitku gateway.
   */
  async syncPaymentStatus(
    paymentId: string,
    contextId: string,
  ): Promise<PaymentResponseDto> {
    assertCapabilityLive("payment");
    const normalizedPaymentId = requireContextValue(paymentId, "paymentId");
    const payment = await apiRequest<PaymentResponseDto>(
      `/payments/${encodeURIComponent(normalizedPaymentId)}/sync`,
      {
        method: "POST",
        adapter: value => parsePaymentResponse(value, contextId, normalizedPaymentId),
      },
    );
    invalidateCachedBillingOrderByOrderId(contextId);
    return payment;
  },

  /**
   * Submit a payment using only a server-issued billing-order context.
   */
  async createPayment(input: CreatePaymentInput): Promise<PaymentResponseDto> {
    assertCapabilityLive("payment");
    const context = requireServerPaymentContext(input.context);
    const payload: CreatePaymentDto = {
      methodType: input.methodType,
      channelCode: toPaymentInstructionChannelCode(input.channelCode),
      contextType: "BILLING_ORDER",
      contextId: context.billingOrderId,
      ...(input.metadata === undefined
        ? {}
        : { metadata: input.metadata }),
    };

    const payment = await apiRequest<PaymentResponseDto>("/payments", {
      method: "POST",
      body: JSON.stringify(payload),
      adapter: (value) => parsePaymentResponse(value, payload.contextId),
    });
    invalidateCachedBillingOrderByOrderId(payload.contextId);
    return payment;
  },

  /** Fetch official server payment invoice / receipt. */
  async getPaymentInvoice(
    paymentId: string,
    signal?: AbortSignal,
  ): Promise<ReturnType<typeof parseInvoice>> {
    const id = requireContextValue(paymentId, "paymentId");
    return apiRequest(`/payments/${encodeURIComponent(id)}/invoice`, {
      signal,
      adapter: value => parseInvoice(value, id),
    });
  },

  /** Cancel a pending payment before settlement. */
  async cancelPayment(paymentId: string, reason: string): Promise<unknown> {
    const id = requireContextValue(paymentId, "paymentId");
    return apiRequest(`/payments/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
      adapter: (v) => v,
    });
  },
};
