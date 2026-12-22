import { z } from "zod";
import { ApiError, apiRequest } from "../client";
import { zodAdapter, withQueryParams } from "../response";
import { assertCapabilityLive } from "@/config/capabilities";
import {
  type BillingOrderResponseDto,
  type CreateBillingOrderDto,
  type ServerPaymentContext,
} from "@/types/api";
import { mintServerPaymentContext, requireContextValue } from "./context";

const billingPreviewSchema = z.object({
  consultationId: z.string().min(1),
  orderType: z.string(),
  payerType: z.string(),
  durationMinutes: z.number().positive(),
  currency: z.literal("IDR"),
  priceSource: z.enum(["SERVICE_RATE", "PACKAGE", "EXTENSION_PRODUCT"]).optional(),
  priceSourceId: z.string().min(1).optional(),
  priceSourceVersion: z.number().int().positive().optional(),
  pricingProduct: z.object({
    name: z.string().trim().min(1).optional(),
    productId: z.string().optional(),
    version: z.number().optional(),
    amount: z.number().optional(),
    currency: z.string().optional(),
  }).nullish(),
  baseAmount: z.number().nonnegative(),
  discountAmount: z.number().nonnegative(),
  discountEligible: z.boolean(),
  netAmount: z.number().nonnegative(),
  estimatedGatewayFee: z.number().nonnegative().nullish(),
  estimatedTotalPayable: z.number().nonnegative().nullish(),
  estimateExpiresAt: z.string(),
});

const billingOrderResponseSchema = z
  .object({
    id: z.string().min(1),
    consultationId: z.string().min(1),
    patientId: z.string().min(1),
    payerType: z.string(),
    orderType: z.string(),
    durationMinutes: z.number(),
    grossAmount: z.number(),
    discountAmount: z.number(),
    totalAmount: z.number(),
    currency: z.literal("IDR"),
    paymentStatus: z.string(),
    claimStatus: z.string().optional(),
    gatewayChannel: z.unknown().nullable().optional(),
    paymentId: z.string().nullable().optional(),
    expiresAt: z.string().nullable().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough();

interface BrandedBillingOrderDto extends BillingOrderResponseDto {
  serverPaymentContext: ServerPaymentContext;
}

function billingOrderWithContextAdapter(value: unknown, consultationId: string, orderType?: string): BrandedBillingOrderDto {
  const parsed = zodAdapter(billingOrderResponseSchema)(value);
  if (parsed.consultationId !== consultationId || (orderType && parsed.orderType !== orderType)) {
    latestBillingOrderCache.delete(consultationId);
    throw new ApiError("Tagihan tidak sesuai dengan sesi ini.", 409, "ORDER_MISMATCH");
  }
  const serverPaymentContext = mintServerPaymentContext({
    consultationId: parsed.consultationId,
    billingOrderId: parsed.id,
  });
  return {
    ...parsed,
    serverPaymentContext,
  };
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`)
    .join(",")}}`;
}

type BillingOrderIntent = Omit<
  CreateBillingOrderDto,
  "idempotencyKey"
> & {
  idempotencyKey?: string;
};

export function createBillingOrderIdempotencyKey(
  consultationId: string,
  intent: BillingOrderIntent,
): string {
  const normalizedConsultationId = consultationId.trim();
  const parts = [
    normalizedConsultationId,
    intent.orderType,
    String(intent.durationMinutes),
    intent.payerType,
    intent.practitionerType ?? "",
    stableSerialize(intent.level),
    intent.discountCode ?? "",
    intent.gatewayChannel ?? "",
    ...(intent.extensionProductId ? [intent.extensionProductId] : []),
  ];

  return `billing-order:${parts.map((part) => encodeURIComponent(part ?? "")).join("|")}`;
}

const BILLING_ORDER_CACHE_TTL_MS = 5000;
const latestBillingOrderCache = new Map<
  string,
  { order: BrandedBillingOrderDto; cachedAt: number }
>();

export function invalidateCachedBillingOrderByOrderId(billingOrderId?: string): void {
  if (!billingOrderId) return;
  for (const [consultationId, entry] of latestBillingOrderCache.entries()) {
    if (entry.order.id === billingOrderId) {
      latestBillingOrderCache.delete(consultationId);
    }
  }
}

export function clearBillingOrders() {
  latestBillingOrderCache.clear();
}

export const billingOrders = {
  getCachedBillingOrder(
    consultationId?: string,
  ): BrandedBillingOrderDto | undefined {
    const key = consultationId?.trim();
    const entry = key ? latestBillingOrderCache.get(key) : undefined;
    if (key && entry && Date.now() - entry.cachedAt >= BILLING_ORDER_CACHE_TTL_MS) {
      latestBillingOrderCache.delete(key);
      return undefined;
    }
    return entry?.order;
  },

  /**
   * Fetch current active billing order for a consultation and mint validated context.
   * Uses a short-lived cache after createBillingOrder unless `forceRefresh` is requested.
   */
  async getCurrentBillingOrder(
    consultationId: string,
    signalOrOptions?: AbortSignal | { signal?: AbortSignal; forceRefresh?: boolean; orderType?: CreateBillingOrderDto["orderType"] },
  ): Promise<BrandedBillingOrderDto | null> {
    assertCapabilityLive("payment");
    const normalizedConsultationId = requireContextValue(
      consultationId,
      "consultationId",
    );
    const signal =
      signalOrOptions && "aborted" in signalOrOptions
        ? signalOrOptions
        : signalOrOptions?.signal;
    const forceRefresh =
      signalOrOptions && !("aborted" in signalOrOptions)
        ? Boolean(signalOrOptions.forceRefresh)
        : false;

    const orderType = signalOrOptions && !("aborted" in signalOrOptions)
      ? signalOrOptions.orderType : undefined;
    if (!forceRefresh) {
      const cached = latestBillingOrderCache.get(normalizedConsultationId);
      if (cached && cached.order.orderType === (orderType ?? "INITIAL") && Date.now() - cached.cachedAt < BILLING_ORDER_CACHE_TTL_MS) {
        return cached.order;
      }
    }
    const order = await apiRequest<BrandedBillingOrderDto | null>(
      withQueryParams(`/consultations/${encodeURIComponent(normalizedConsultationId)}/billing-orders/current`, { orderType: orderType === "INITIAL" ? undefined : orderType }),
      {
        method: "GET",
        signal,
        allowEmpty: true,
        adapter: (value) =>
          value == null ? null : billingOrderWithContextAdapter(value, normalizedConsultationId, orderType),
      },
    ).catch((error: unknown) => {
      if (error instanceof ApiError && error.statusCode === 404) {
        latestBillingOrderCache.delete(normalizedConsultationId);
      }
      throw error;
    });
    if (!order) {
      latestBillingOrderCache.delete(normalizedConsultationId);
      return null;
    }
    latestBillingOrderCache.set(normalizedConsultationId, {
      order,
      cachedAt: Date.now(),
    });
    return order;
  },

  /**
   * Preview server-side fee breakdown and discount eligibility for a consultation order.
   */
  async previewBillingOrder(
    consultationId: string,
    dto: {
      orderType: "INITIAL" | "EXTENSION" | "FOLLOW_UP";
      durationMinutes: number;
      extensionProductId?: string;
      payerType?: "SELF_PAY" | "BPJS";
      discountCode?: string;
      gatewayChannel?: string;
    },
    signal?: AbortSignal,
  ) {
    assertCapabilityLive("payment");
    const normalizedConsultationId = requireContextValue(
      consultationId,
      "consultationId",
    );
    return apiRequest<z.infer<typeof billingPreviewSchema>>(
      `/consultations/${encodeURIComponent(normalizedConsultationId)}/billing-orders/preview`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        signal,
        adapter: value => {
          const quote = billingPreviewSchema.parse(value);
          if (quote.consultationId !== normalizedConsultationId || quote.orderType !== dto.orderType ||
              quote.durationMinutes !== dto.durationMinutes || quote.payerType !== dto.payerType ||
              (dto.extensionProductId && (quote.priceSource !== "EXTENSION_PRODUCT" ||
                quote.priceSourceId !== dto.extensionProductId)) ||
              (quote.priceSource === "PACKAGE" && (dto.orderType !== "INITIAL" ||
                !quote.priceSourceId || !quote.priceSourceVersion ||
                quote.pricingProduct?.productId !== quote.priceSourceId ||
                quote.pricingProduct.version !== quote.priceSourceVersion ||
                quote.pricingProduct.amount !== quote.baseAmount ||
                quote.pricingProduct.currency !== quote.currency)) ||
              !(Date.parse(quote.estimateExpiresAt) > Date.now())) {
            throw new ApiError("Rincian biaya perlu dimuat ulang.", 409, "QUOTE_MISMATCH");
          }
          return quote;
        },
      },
    );
  },

  /**
   * Create a billing order. Returns the server-issued BillingOrderResponseDto
   * and attaches a minted, validated ServerPaymentContext.
   */
  async createBillingOrder(
    consultationId: string,
    dto: CreateBillingOrderDto,
  ): Promise<BrandedBillingOrderDto> {
    assertCapabilityLive("payment");
    const normalizedConsultationId = requireContextValue(
      consultationId,
      "consultationId",
    );

    const order = await apiRequest<BrandedBillingOrderDto>(
      `/consultations/${encodeURIComponent(normalizedConsultationId)}/billing-orders`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: value => billingOrderWithContextAdapter(value, normalizedConsultationId, dto.orderType),
      },
    );
    latestBillingOrderCache.set(normalizedConsultationId, {
      order,
      cachedAt: Date.now(),
    });
    return order;
  },
};
