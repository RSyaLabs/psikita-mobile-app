import { z } from "zod";
import { ApiError } from "../client";
import { isRecord } from "../response";
import { type PaymentResponseDto, type PaymentTransactionStatus } from "@/types/api";

function resolveInstructionCheckoutUrl(instruction: unknown): string | undefined {
  if (!isRecord(instruction)) return undefined;
  for (const candidate of [instruction.checkoutUrl, instruction.paymentUrl]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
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
  payment: z.infer<typeof paymentSchema>,
  expectedContextId: string,
): PaymentResponseDto => {

  if (
    payment.contextType !== undefined &&
    payment.contextType !== "BILLING_ORDER"
  ) {
    throw new Error("Payment context type does not match the request");
  }

  if (
    payment.contextId !== undefined &&
    payment.contextId !== expectedContextId
  ) {
    throw new Error("Payment context ID does not match the request");
  }

  const instruction = payment.instruction;
  const resolvedContextId = payment.contextId ?? expectedContextId;
  return {
    id: payment.id,
    status: payment.status,
    billingOrderId: resolvedContextId,
    transactionStatus: paymentStatusMap[payment.status],
    paymentType: instruction?.methodType ?? payment.contextType ?? "BILLING_ORDER",
    grossAmount: payment.amount,
    vaNumber:
      instruction &&
      instruction.methodType === "VIRTUAL_ACCOUNT" &&
      "accountNumber" in instruction &&
      typeof instruction.accountNumber === "string"
        ? instruction.accountNumber
        : undefined,
    paymentUrl: resolveInstructionCheckoutUrl(instruction),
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
export function parsePaymentResponse(
  value: unknown,
  expectedContextId: string,
  expectedPaymentId?: string,
): PaymentResponseDto {
  if (isRecord(value) && value.billingOrderId != null && value.billingOrderId !== expectedContextId) {
    throw new ApiError("Pembayaran tidak sesuai dengan tagihan.", 409, "BILLING_MISMATCH");
  }
  const fullParsed = paymentSchema.safeParse(value);
  if (expectedPaymentId && (!fullParsed.success || fullParsed.data.id !== expectedPaymentId)) {
    throw new ApiError("Transaksi belum dapat dipastikan.", 409, "PAYMENT_MISMATCH");
  }
  if (fullParsed.success) {
    return paymentAdapter(fullParsed.data, expectedContextId);
  }

  // CreatePaymentHandler in core-api returns the raw payment instruction object directly
  // without wrapper `{ id, status, amount }` fields.
  const instruction = paymentInstructionSchema.parse(value);
  if (instruction.contextId != null && instruction.contextId !== expectedContextId) {
    throw new ApiError("Pembayaran tidak sesuai dengan tagihan.", 409, "BILLING_MISMATCH");
  }
  const rawRecord = isRecord(value) ? value : {};
  const metaRecord = isRecord(rawRecord.metadata) ? rawRecord.metadata : undefined;
  const resolvedId =
    typeof rawRecord.id === "string" && rawRecord.id.trim()
      ? rawRecord.id
      : typeof metaRecord?.paymentId === "string" && metaRecord.paymentId.trim()
        ? metaRecord.paymentId
        : undefined;
  const resolvedAmount =
    typeof rawRecord.amount === "number" && Number.isFinite(rawRecord.amount)
      ? rawRecord.amount
      : typeof metaRecord?.amount === "number" && Number.isFinite(metaRecord.amount)
        ? metaRecord.amount
        : undefined;

  return {
    id: resolvedId,
    billingOrderId: expectedContextId,
    paymentType: instruction.methodType,
    grossAmount: resolvedAmount,
    vaNumber:
      instruction.methodType === "VIRTUAL_ACCOUNT" &&
      "accountNumber" in instruction &&
      typeof instruction.accountNumber === "string"
        ? instruction.accountNumber
        : undefined,
    paymentUrl: resolveInstructionCheckoutUrl(instruction),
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
