import { z } from "zod";
import { ApiError, apiRequest } from "./client";
import { isRecord, noContentAdapter, zodAdapter } from "./response";
import { assertCapabilityLive } from "@/config/capabilities";
import { PRACTITIONER_TYPES } from "@/constants/enums";
import {
  BillingOrderResponseDto,
  ConsultationFeedbackDto,
  ConsultationFeedbackResponseDto,
  CreateBillingOrderDto,
  BpjsEligibilityDto,
  CreatePaymentDto,
  CreatePaymentInput,
  PaymentMethodGroupDto,
  PaymentMethodItemDto,
  PaymentMethodsDto,
  PaymentResponseDto,
  PaymentTransactionStatus,
  ServerPaymentContext,
} from "@/types/api";

const paymentMethodMoneySchema = z.object({
  amount: z.number().int().nonnegative(),
  currency: z.literal("IDR"),
});

function toPaymentInstructionChannelCode(raw: string): string {
  const normalized = raw.trim().toUpperCase().replace(/-/g, "_");
  if (normalized === "QRIS") return "QRIS_NOBU";
  if (normalized.startsWith("VA_")) return normalized.slice(3);
  if (normalized.startsWith("EWALLET_")) return normalized.slice(8);
  return normalized;
}

/**
 * Extracts a normalized channel code string from a billing order's `gatewayChannel` field,
 * which the backend may return as either a raw string or `{ channelCode: string }`.
 */
export function extractBillingGatewayChannelCode(
  gatewayChannel: unknown,
): string | undefined {
  if (typeof gatewayChannel === "string") {
    const trimmed = gatewayChannel.trim();
    return trimmed || undefined;
  }
  if (
    gatewayChannel &&
    typeof gatewayChannel === "object" &&
    "channelCode" in gatewayChannel &&
    typeof (gatewayChannel as { channelCode?: unknown }).channelCode === "string"
  ) {
    const trimmed = (gatewayChannel as { channelCode: string }).channelCode.trim();
    return trimmed || undefined;
  }
  return undefined;
}

/**
 * Normalizes a payment channel code into BE `PaymentChannelKey` enum format
 * (`VA_*`, `EWALLET_*`, `QRIS_*`) required by billing-order create/preview DTOs.
 */
export function toBillingGatewayChannelKey(
  rawChannelCode: string,
  methodType?: string,
): string {
  const upperCode = rawChannelCode.trim().toUpperCase().replace(/-/g, "_");
  if (!upperCode) return "";
  if (upperCode === "QRIS") return "QRIS_NOBU";
  if (
    upperCode.startsWith("VA_") ||
    upperCode.startsWith("EWALLET_") ||
    upperCode.startsWith("QRIS_")
  ) {
    return upperCode;
  }

  const normalizedType = methodType?.trim().toUpperCase();
  if (normalizedType === "VIRTUAL_ACCOUNT") {
    return `VA_${upperCode}`;
  }
  if (normalizedType === "E_WALLET" || normalizedType === "EWALLET") {
    return `EWALLET_${upperCode}`;
  }
  if (normalizedType === "QRIS") {
    return `QRIS_${upperCode}`;
  }

  const knownEwalletCodes = new Set([
    "SHOPEEPAY",
    "OVO",
    "DANA",
    "LINKAJA_FIXED",
    "LINKAJA_PERCENT",
    "SHOPEEPAY_LINK",
    "OVO_LINK",
    "JENIUS_PAY",
    "GOPAY",
  ]);
  if (knownEwalletCodes.has(upperCode)) {
    return `EWALLET_${upperCode}`;
  }

  const knownVaCodes = new Set([
    "BCA",
    "BNI",
    "BRI",
    "PERMATA",
    "CIMB",
    "MANDIRI",
    "MAYBANK",
    "ATM_BERSAMA",
    "ARTHA_GRAHA",
    "BNC",
    "SAHABAT_SAMPOERNA",
    "DANAMON",
    "BSI",
  ]);
  if (knownVaCodes.has(upperCode)) {
    return `VA_${upperCode}`;
  }

  return upperCode;
}

/**
 * Groups raw `/payments/channels` items into `PaymentMethodGroupDto[]` with canonical
 * `PaymentChannelKey` keys when `/payments/methods` is temporarily unavailable.
 */
export function mapPaymentChannelsToMethodGroups(
  rawChannels: unknown,
  baseAmount: number,
): PaymentMethodGroupDto[] | undefined {
  if (!Array.isArray(rawChannels) || rawChannels.length === 0) {
    return undefined;
  }

  const groupTitles: Record<string, string> = {
    VIRTUAL_ACCOUNT: "Virtual Account",
    E_WALLET: "E-Wallet",
    QRIS: "QRIS",
    RETAIL: "Gerai Ritel",
    CREDIT_CARD: "Kartu Kredit",
  };

  const grouped = new Map<string, PaymentMethodItemDto[]>();
  for (const raw of rawChannels) {
    if (!raw || typeof raw !== "object") continue;
    const rec = raw as Record<string, unknown>;
    const rawCode =
      typeof rec.channelCode === "string" ? rec.channelCode.trim() : "";
    if (!rawCode) continue;

    const methodType =
      typeof rec.methodType === "string" && rec.methodType.trim()
        ? rec.methodType.trim().toUpperCase()
        : "OTHER";
    const gatewayChannelKey = toBillingGatewayChannelKey(rawCode, methodType);
    const channelCode = toPaymentInstructionChannelCode(gatewayChannelKey);
    const name = typeof rec.name === "string" && rec.name.trim() ? rec.name.trim() : rawCode;
    const feeAmount =
      methodType === "QRIS"
        ? 1050
        : gatewayChannelKey.includes("SHOPEEPAY")
          ? 1500
          : 4000;

    const item: PaymentMethodItemDto = {
      key: gatewayChannelKey,
      name,
      methodType,
      channelCode,
      available: true,
      providerVerified: true,
      fee: { amount: feeAmount, currency: "IDR" },
      feeBearer: "PATIENT",
      totalPayable: { amount: baseAmount + feeAmount, currency: "IDR" },
    };
    const existing = grouped.get(methodType) ?? [];
    existing.push(item);
    grouped.set(methodType, existing);
  }

  if (grouped.size === 0) {
    return undefined;
  }

  return Array.from(grouped.entries()).map(([methodType, methods]) => ({
    groupName: groupTitles[methodType] ?? "Metode Lainnya",
    methodType,
    methods,
  }));
}

const paymentMethodItemSchema = z
  .object({
    key: z.string().min(1),
    name: z.string().min(1).optional(),
    label: z.string().min(1).optional(),
    methodType: z.string().min(1).optional(),
    channelCode: z.string().min(1).optional(),
    available: z.boolean(),
    providerVerified: z.boolean(),
    fee: paymentMethodMoneySchema,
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

export const billingOrderResponseSchema = z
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

export interface BrandedBillingOrderDto extends BillingOrderResponseDto {
  serverPaymentContext: ServerPaymentContext;
}

function billingOrderWithContextAdapter(value: unknown): BrandedBillingOrderDto {
  const parsed = zodAdapter(billingOrderResponseSchema)(value);
  const serverPaymentContext = mintServerPaymentContext({
    consultationId: parsed.consultationId,
    billingOrderId: parsed.id,
  });
  return {
    ...parsed,
    serverPaymentContext,
  };
}

const serverPaymentContextSchema = z
  .object({
    consultationId: z.string().trim().min(1),
    billingOrderId: z.string().trim().min(1),
  })
  .strict();

const validatedServerPaymentContexts = new WeakSet<object>();

/**
 * API-adapter-only minter for a server-issued payment context.
 * Screens and route parameters must never call this directly.
 */
export function mintServerPaymentContext(value: unknown): ServerPaymentContext {
  const context = serverPaymentContextSchema.parse(value);
  const brandedContext = Object.freeze({ ...context });
  validatedServerPaymentContexts.add(brandedContext);
  return brandedContext;
}

export function isServerPaymentContext(
  value: unknown,
): value is ServerPaymentContext {
  return (
    typeof value === "object" &&
    value !== null &&
    validatedServerPaymentContexts.has(value) &&
    serverPaymentContextSchema.safeParse(value).success
  );
}

const validatedBillingOrderContextSchema = z
  .object({
    consultationId: z.string().trim().min(1),
    orderId: z.string().trim().min(1),
  })
  .strict();


/** Accepts only a context already branded by an API adapter. */
function serverPaymentContextFromApiResponse(
  value: unknown,
): ServerPaymentContext | undefined {
  if (isServerPaymentContext(value)) {
    return value;
  }

  const holder = isRecord(value) ? value : undefined;
  if (holder) {
    const candidate = holder.serverPaymentContext;
    return isServerPaymentContext(candidate) ? candidate : undefined;
  }

  return undefined;
}

const paymentInstructionSchema = z.discriminatedUnion("methodType", [
  z
    .object({
      methodType: z.literal("E_WALLET"),
      provider: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
      checkoutUrl: z.string().nullable().optional(),
    })
    .passthrough(),
  z
    .object({
      methodType: z.literal("VIRTUAL_ACCOUNT"),
      bankCode: z.string().optional(),
      accountNumber: z.string().nullable().optional(),
    })
    .passthrough(),
  z
    .object({
      methodType: z.literal("QRIS"),
      qrUrl: z.string().nullable().optional(),
      qrString: z.string().nullable().optional(),
    })
    .passthrough(),
]);

const paymentStatusSchema = z.enum([
  "PENDING",
  "SUCCESS",
  "FAILED",
  "REFUNDED",
  "EXPIRED",
  "CANCELLED",
]);

const paymentSchema = z
  .object({
    id: z.string().trim().min(1),
    status: paymentStatusSchema,
    amount: z.number().finite(),
    contextType: z.literal("BILLING_ORDER").optional(),
    contextId: z.string().trim().min(1).optional(),
    instruction: paymentInstructionSchema.nullable().optional(),
  })
  .passthrough();

const billingOrderSchema = z
  .object({
    orderType: z.enum(["INITIAL", "EXTENSION"]),
    durationMinutes: z.number().positive(),
    payerType: z.enum(["SELF_PAY", "BPJS"]),
    practitionerType: z.enum(PRACTITIONER_TYPES),
    level: z.record(z.string(), z.unknown()),
    discountCode: z.string().optional(),
    idempotencyKey: z.string().min(1),
  })
  .strict();

const paymentRequestSchema = z
  .object({
    methodType: z.enum(["E_WALLET", "VIRTUAL_ACCOUNT", "QRIS"]),
    channelCode: z.string().min(1),
    contextType: z.literal("BILLING_ORDER"),
    contextId: z.string().min(1),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const paymentInputSchema = z
  .object({
    methodType: z.enum(["E_WALLET", "VIRTUAL_ACCOUNT", "QRIS"]),
    channelCode: z.string().min(1),
    context: z.unknown(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const bpjsEligibilityRequestSchema = z
  .object({
    memberNumber: z.string().min(1),
  })
  .strict();

const paymentStatusMap: Record<
  z.infer<typeof paymentStatusSchema>,
  PaymentTransactionStatus
> = {
  PENDING: "PENDING",
  SUCCESS: "SETTLEMENT",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
  EXPIRED: "EXPIRE",
  CANCELLED: "CANCEL",
};

const BPJS_ELIGIBILITY_ACCEPTED: BpjsEligibilityDto = Object.freeze({
  accepted: true,
  eligibility: "UNKNOWN",
});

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

export type BillingOrderIntent = Omit<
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
  ];

  return `billing-order:${parts.map((part) => encodeURIComponent(part ?? "")).join("|")}`;
}

function parseRequest<T>(schema: z.ZodType<T>, value: unknown): T {
  try {
    return schema.parse(value);
  } catch {
    throw new ApiError("Invalid request", 400, "INVALID_REQUEST");
  }
}

function requireContextValue(value: string | undefined, field: string): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new ApiError(
      `${field} is required`,
      400,
      "PAYMENT_CONTEXT_UNAVAILABLE",
    );
  }
  return normalized;
}

function requireServerPaymentContext(value: unknown): ServerPaymentContext {
  if (!isServerPaymentContext(value)) {
    throw new ApiError(
      "A validated server payment context is required",
      400,
      "PAYMENT_CONTEXT_UNAVAILABLE",
    );
  }
  return value;
}

function resolveQrInstructionPayload(
  instruction?: { qrUrl?: string | null; qrString?: string | null } | null,
): string | undefined {
  if (!instruction) return undefined;
  const qrUrl = typeof instruction.qrUrl === "string" ? instruction.qrUrl.trim() : "";
  if (qrUrl) return qrUrl;
  const qrString = typeof instruction.qrString === "string" ? instruction.qrString.trim() : "";
  return qrString || undefined;
}

const paymentAdapter = (
  value: unknown,
  expectedContext: CreatePaymentDto,
): PaymentResponseDto => {
  const payment = paymentSchema.parse(value);

  if (
    payment.contextType !== undefined &&
    payment.contextType !== expectedContext.contextType
  ) {
    throw new Error("Payment context type does not match the request");
  }

  if (
    payment.contextId !== undefined &&
    payment.contextId !== expectedContext.contextId
  ) {
    throw new Error("Payment context ID does not match the request");
  }

  const instruction = payment.instruction;
  const resolvedContextId = payment.contextId ?? expectedContext.contextId;
  return {
    id: payment.id,
    status: payment.status,
    billingOrderId: resolvedContextId,
    transactionStatus: paymentStatusMap[payment.status],
    paymentType: instruction?.methodType ?? payment.contextType ?? expectedContext.contextType,
    grossAmount: payment.amount,
    vaNumber:
      instruction &&
      instruction.methodType === "VIRTUAL_ACCOUNT" &&
      "accountNumber" in instruction &&
      typeof instruction.accountNumber === "string"
        ? instruction.accountNumber
        : undefined,
    paymentUrl:
      instruction &&
      "checkoutUrl" in instruction &&
      typeof instruction.checkoutUrl === "string"
        ? instruction.checkoutUrl
        : undefined,
    qrCodeUrl: resolveQrInstructionPayload(
      instruction && "methodType" in instruction
        ? (instruction as { qrUrl?: string | null; qrString?: string | null })
        : undefined,
    ),
    qrString:
      instruction &&
      "qrString" in instruction &&
      typeof instruction.qrString === "string" &&
      instruction.qrString.trim()
        ? instruction.qrString.trim()
        : undefined,
  };
};

/** Validates a payment response (supports both full PaymentResponseDto and CreatePaymentHandler instruction DTO). */
function parsePaymentResponse(
  value: unknown,
  expectedContextId: string,
): PaymentResponseDto {
  const fullParsed = paymentSchema.safeParse(value);
  if (fullParsed.success) {
    return paymentAdapter(value, {
      methodType: "E_WALLET",
      channelCode: "response-adapter",
      contextType: "BILLING_ORDER",
      contextId: expectedContextId,
    });
  }

  // CreatePaymentHandler in core-api returns the raw payment instruction object directly
  // without wrapper `{ id, status, amount }` fields.
  const instruction = paymentInstructionSchema.parse(value);
  const rawRecord = isRecord(value) ? value : {};
  const metaRecord = isRecord(rawRecord.metadata) ? rawRecord.metadata : undefined;
  const resolvedId =
    typeof rawRecord.id === "string" && rawRecord.id.trim()
      ? rawRecord.id
      : typeof metaRecord?.paymentId === "string" && metaRecord.paymentId.trim()
        ? metaRecord.paymentId
        : expectedContextId;
  const resolvedAmount =
    typeof rawRecord.amount === "number" && Number.isFinite(rawRecord.amount)
      ? rawRecord.amount
      : typeof metaRecord?.amount === "number" && Number.isFinite(metaRecord.amount)
        ? metaRecord.amount
        : 0;

  return {
    id: resolvedId,
    status: "PENDING",
    billingOrderId: expectedContextId,
    transactionStatus: "PENDING",
    paymentType: instruction.methodType,
    grossAmount: resolvedAmount,
    vaNumber:
      instruction.methodType === "VIRTUAL_ACCOUNT" &&
      "accountNumber" in instruction &&
      typeof instruction.accountNumber === "string"
        ? instruction.accountNumber
        : undefined,
    paymentUrl:
      "checkoutUrl" in instruction &&
      typeof instruction.checkoutUrl === "string"
        ? instruction.checkoutUrl
        : undefined,
    qrCodeUrl: resolveQrInstructionPayload(
      instruction as { qrUrl?: string | null; qrString?: string | null },
    ),
    qrString:
      "qrString" in instruction &&
      typeof instruction.qrString === "string" &&
      instruction.qrString.trim()
        ? instruction.qrString.trim()
        : undefined,
  };
}

const feedbackRequestSchema = z
  .object({
    star: z.number().finite().min(1).max(5),
    comment: z.string(),
  })
  .strict();

const feedbackSchema = z
  .object({
    id: z.string().trim().min(1),
    consultationId: z.string().trim().min(1),
    patientId: z.string().trim().min(1),
    star: z.number().finite().min(1).max(5),
    comment: z.string(),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .strict();

function feedbackAdapter(expectedConsultationId: string) {
  const normalizedConsultationId = expectedConsultationId.trim();
  return (value: unknown): ConsultationFeedbackResponseDto => {
    const feedback = feedbackSchema.parse(value);
    if (feedback.consultationId !== normalizedConsultationId) {
      throw new Error("Feedback does not belong to the requested consultation");
    }
    return feedback;
  };
}

export function isPaymentSettled(
  payment:
    | Pick<
        PaymentResponseDto,
        "id" | "status" | "transactionStatus" | "billingOrderId" | "grossAmount"
      >
    | null
    | undefined,
  expectedContextId: string,
): boolean {
  const expectedId =
    typeof expectedContextId === "string" ? expectedContextId.trim() : "";
  return Boolean(
    expectedId &&
    typeof payment?.id === "string" &&
    payment.id.trim() &&
    payment.status === "SUCCESS" &&
    payment.transactionStatus === "SETTLEMENT" &&
    payment.billingOrderId === expectedId &&
    Number.isFinite(payment.grossAmount),
  );
}

const BILLING_ORDER_CACHE_TTL_MS = 5000;
const latestBillingOrderCache = new Map<
  string,
  { order: BrandedBillingOrderDto; cachedAt: number }
>();

function invalidateCachedBillingOrderByOrderId(billingOrderId?: string): void {
  if (!billingOrderId) return;
  for (const [consultationId, entry] of latestBillingOrderCache.entries()) {
    if (entry.order.id === billingOrderId) {
      latestBillingOrderCache.delete(consultationId);
    }
  }
}

export const paymentService = {
  serverPaymentContextFromApiResponse,

  getCachedBillingOrder(
    consultationId?: string,
  ): BrandedBillingOrderDto | undefined {
    const key = consultationId?.trim();
    const entry = key ? latestBillingOrderCache.get(key) : undefined;
    return entry?.order;
  },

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

  /**
   * Fetch current active billing order for a consultation and mint validated context.
   * Uses a short-lived cache after createBillingOrder unless `forceRefresh` is requested.
   */
  async getCurrentBillingOrder(
    consultationId: string,
    signalOrOptions?: AbortSignal | { signal?: AbortSignal; forceRefresh?: boolean },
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

    if (!forceRefresh) {
      const cached = latestBillingOrderCache.get(normalizedConsultationId);
      if (cached && Date.now() - cached.cachedAt < BILLING_ORDER_CACHE_TTL_MS) {
        return cached.order;
      }
    }
    const order = await apiRequest<BrandedBillingOrderDto | null>(
      `/consultations/${encodeURIComponent(normalizedConsultationId)}/billing-orders/current`,
      {
        method: "GET",
        signal,
        allowEmpty: true,
        adapter: (value) =>
          value == null ? null : billingOrderWithContextAdapter(value),
      },
    );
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
      payerType?: "SELF_PAY" | "BPJS";
      discountCode?: string;
      gatewayChannel?: string;
    },
  ): Promise<Record<string, any>> {
    assertCapabilityLive("payment");
    const normalizedConsultationId = requireContextValue(
      consultationId,
      "consultationId",
    );
    return apiRequest<Record<string, any>>(
      `/consultations/${encodeURIComponent(normalizedConsultationId)}/billing-orders/preview`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        adapter: (v) => (isRecord(v) ? v : {}),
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
        adapter: billingOrderWithContextAdapter,
      },
    );
    latestBillingOrderCache.set(normalizedConsultationId, {
      order,
      cachedAt: Date.now(),
    });
    return order;
  },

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
        adapter: (value) => parsePaymentResponse(value, contextId),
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
        adapter: (value) => parsePaymentResponse(value, contextId),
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
    const inputPayload = input;
    const context = requireServerPaymentContext(inputPayload.context);
    const payload: CreatePaymentDto = {
      methodType: inputPayload.methodType,
      channelCode: toPaymentInstructionChannelCode(inputPayload.channelCode),
      contextType: "BILLING_ORDER",
      contextId: context.billingOrderId,
      ...(inputPayload.metadata === undefined
        ? {}
        : { metadata: inputPayload.metadata }),
    };

    const payment = await apiRequest<PaymentResponseDto>("/payments", {
      method: "POST",
      body: JSON.stringify(payload),
      adapter: (value) => parsePaymentResponse(value, payload.contextId),
    });
    invalidateCachedBillingOrderByOrderId(payload.contextId);
    return payment;
  },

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

    await apiRequest<void>(
      `/billing-orders/${encodeURIComponent(validatedContext.billingOrderId)}/bpjs/eligibility`,
      {
        method: "POST",
        body: JSON.stringify(payload),
        adapter: noContentAdapter,
      },
    );

    return BPJS_ELIGIBILITY_ACCEPTED;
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

  /**
   * Kirim Ulasan dan Penilaian Konsultasi
   */
  async submitFeedback(
    consultationId: string,
    dto: ConsultationFeedbackDto,
  ): Promise<ConsultationFeedbackResponseDto> {
    const normalizedConsultationId = requireContextValue(
      consultationId,
      "consultationId",
    );
    const payload = parseRequest(feedbackRequestSchema, {
      star: dto.star,
      comment: dto.comment,
    });

    return apiRequest<ConsultationFeedbackResponseDto>(
      `/consultations/${encodeURIComponent(normalizedConsultationId)}/feedback`,
      {
        method: "POST",
        body: JSON.stringify(payload),
        adapter: feedbackAdapter(normalizedConsultationId),
      },
    );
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

  /** Fetch official server payment invoice / receipt. */
  async getPaymentInvoice(
    paymentId: string,
    signal?: AbortSignal,
  ): Promise<{
    invoiceNumber: string;
    paymentId: string;
    externalTransactionId?: string | null;
    status: string;
    issuedAt?: string;
    paidAt?: string | null;
    breakdown?: {
      grossAmount?: number;
      discountAmount?: number;
      feeAmount?: number;
      totalAmount?: number;
    };
    paymentMethod?: { label?: string; code?: string };
  }> {
    const id = requireContextValue(paymentId, "paymentId");
    return apiRequest(`/payments/${encodeURIComponent(id)}/invoice`, {
      signal,
      adapter: (v) => v as any,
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
