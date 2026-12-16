import { z } from "zod";
import { apiRequest } from "../client";
import { zodAdapter } from "../response";
import { assertCapabilityLive } from "@/config/capabilities";
import { type PaymentMethodsDto } from "@/types/api";

const paymentMethodMoneySchema = z.object({
  amount: z.number().int().nonnegative(),
  currency: z.literal("IDR"),
});

const paymentMethodItemSchema = z
  .object({
    key: z.string().min(1),
    name: z.string().min(1).optional(),
    label: z.string().min(1).optional(),
    iconUrl: z.string().nullable().optional(),
    methodType: z.string().min(1).optional(),
    channelCode: z.string().min(1).optional(),
    available: z.boolean(),
    providerVerified: z.boolean(),
    fee: paymentMethodMoneySchema,
    feeLabel: z.string().optional(),
    feeBearer: z.enum(["PATIENT", "MERCHANT", "INCLUDED"]),
    totalPayable: paymentMethodMoneySchema,
    disabledReason: z.string().nullable().optional(),
  })
  .passthrough();

const paymentMethodGroupSchema = z
  .object({
    groupName: z.string().min(1).optional(),
    label: z.string().min(1).optional(),
    methodType: z.string().min(1),
    methods: z.array(paymentMethodItemSchema),
  })
  .passthrough()
  .transform((group) => ({
    groupName: group.groupName || group.label || group.methodType,
    methodType: group.methodType,
    methods: group.methods.map((item) => ({
      ...item,
      name: item.name || item.label || item.key,
      methodType: item.methodType || group.methodType,
      channelCode: item.channelCode || item.key,
    })),
  }));

export const paymentMethodsSchema = z.object({
  schemaVersion: z.literal(1),
  currency: z.literal("IDR"),
  baseAmount: paymentMethodMoneySchema,
  generatedAt: z.string(),
  estimate: z.boolean(),
  groups: z.array(paymentMethodGroupSchema),
});

export const paymentCatalog = {
  /**
   * Mengambil katalog metode pembayaran Duitku dan kalkulasi biaya resmi dari server.
   */
  async getPaymentMethods(
    amount: number,
    currency = "IDR",
  ): Promise<PaymentMethodsDto> {
    assertCapabilityLive("payment");
    const intAmount = Math.max(1, Math.floor(amount));
    const endpoint = `/payments/methods?amount=${encodeURIComponent(intAmount)}&currency=${encodeURIComponent(currency)}`;
    return apiRequest<PaymentMethodsDto>(endpoint, {
      method: "GET",
      adapter: zodAdapter(paymentMethodsSchema),
    });
  },

  /** Public consultation pricing rates by practitioner type, level, and duration. */
  async getPublicPricing(
    signal?: AbortSignal,
  ): Promise<
    Array<{
      practitionerType: string;
      level: number;
      durationMinutes: number;
      amount: number;
      currency: string;
    }>
  > {
    return apiRequest("/pricing/public", {
      skipAuth: true,
      signal,
      adapter: (v) => (Array.isArray(v) ? v : []),
    });
  },

  /** Supported payment channels configured on Core API. */
  async getPaymentChannels(signal?: AbortSignal): Promise<unknown[]> {
    return apiRequest("/payments/channels", {
      signal,
      adapter: (v) => (Array.isArray(v) ? v : []),
    });
  },
};
