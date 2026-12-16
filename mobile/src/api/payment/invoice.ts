import { z } from "zod";

const amount = z.number().finite().nonnegative();
const timestamp = z.string().refine(value => Number.isFinite(Date.parse(value)));

export function parseInvoice(value: unknown, paymentId: string) {
  return z.object({
    paymentId: z.literal(paymentId),
    invoiceNumber: z.string().trim().min(1),
    status: z.enum(["PENDING", "SUCCESS", "FAILED", "REFUND_PENDING",
      "REFUNDED_PARTIAL", "REFUNDED", "EXPIRED", "CANCELLED"]),
    issuedAt: timestamp,
    paidAt: timestamp.nullish(),
    breakdown: z.object({
      subtotal: amount,
      serviceFee: amount,
      discountAmount: amount,
      bpjsCoveredAmount: amount,
      otherFee: amount,
      totalAmount: amount,
      currency: z.literal("IDR"),
    }),
    paymentMethod: z.object({
      methodType: z.string().min(1),
      channel: z.string().nullish(),
    }),
  }).parse(value);
}
