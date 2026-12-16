import { isPaymentSettled } from "@/api/payment.service";
import type { PaymentResponseDto } from "@/types/api";
import type { PaymentScreenMode } from "@/utils/payment-route";

export type InstructionMode = "va" | "qris" | "shopeepay" | "dana" | "wallet";

const VA_BANK_NAMES: Record<string, { bankLabel: string; methodLabel: string }> = {
  BCA: { bankLabel: "BANK BCA", methodLabel: "BCA Virtual Account" },
  BRI: { bankLabel: "BANK BRI", methodLabel: "BRI Virtual Account" },
  BSI: { bankLabel: "BANK BSI", methodLabel: "BSI Virtual Account" },
  BNI: { bankLabel: "BANK BNI", methodLabel: "BNI Virtual Account" },
  MANDIRI: { bankLabel: "BANK MANDIRI", methodLabel: "Mandiri Virtual Account" },
  PERMATA: { bankLabel: "BANK PERMATA", methodLabel: "Permata Virtual Account" },
  CIMB: { bankLabel: "BANK CIMB NIAGA", methodLabel: "CIMB Niaga Virtual Account" },
  DANAMON: { bankLabel: "BANK DANAMON", methodLabel: "Danamon Virtual Account" },
  MAYBANK: { bankLabel: "BANK MAYBANK", methodLabel: "Maybank Virtual Account" },
  ATM_BERSAMA: { bankLabel: "ATM BERSAMA", methodLabel: "ATM Bersama Virtual Account" },
  ARTHA_GRAHA: { bankLabel: "BANK ARTHA GRAHA", methodLabel: "Artha Graha Virtual Account" },
  BNC: { bankLabel: "BANK NEO COMMERCE", methodLabel: "Bank Neo Commerce Virtual Account" },
  SAMPOERNA: {
    bankLabel: "BANK SAHABAT SAMPOERNA",
    methodLabel: "Sahabat Sampoerna Virtual Account",
  },
};

export function resolvePaymentChannelDisplay(rawChannel?: string): {
  bankLabel: string;
  methodLabel: string;
} {
  const code = (rawChannel || "").trim().toUpperCase();
  if (code.includes("QRIS_SHOPEEPAY")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS ShopeePay" };
  }
  if (code.includes("QRIS_NUSAPAY")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS Nusapay" };
  }
  if (code.includes("QRIS_NOBU")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS Nobu" };
  }
  if (code.includes("QRIS")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS (Semua Pembayaran)" };
  }
  if (code === "EWALLET_SHOPEEPAY_LINK" || code === "SHOPEEPAY_LINK") {
    return { bankLabel: "SHOPEEPAY", methodLabel: "ShopeePay (Akun Tertaut)" };
  }
  if (code.includes("SHOPEE")) {
    return { bankLabel: "SHOPEEPAY", methodLabel: "ShopeePay" };
  }
  if (code === "DANA" || code === "EWALLET_DANA") {
    return { bankLabel: "DANA", methodLabel: "DANA" };
  }
  if (code === "EWALLET_OVO_LINK" || code === "OVO_LINK") {
    return { bankLabel: "OVO", methodLabel: "OVO (Akun Tertaut)" };
  }
  if (code.includes("OVO")) {
    return { bankLabel: "OVO", methodLabel: "OVO" };
  }
  if (code.includes("LINKAJA")) {
    return { bankLabel: "LINKAJA", methodLabel: "LinkAja" };
  }
  if (code.includes("JENIUS")) {
    return { bankLabel: "JENIUS PAY", methodLabel: "Jenius Pay" };
  }
  for (const [key, labels] of Object.entries(VA_BANK_NAMES)) {
    if (code === key || code === `VA_${key}` || code === `VA-${key}` || code.includes(`_${key}`) || code.includes(`VA_${key}`)) {
      return labels;
    }
  }
  const vaSuffix = code.replace(/^VA[-_]?/, "").replace(/_/g, " ").trim();
  if (vaSuffix && code.startsWith("VA")) {
    return {
      bankLabel: `BANK ${vaSuffix}`,
      methodLabel: `${vaSuffix} Virtual Account`,
    };
  }
  if (code === "VIRTUAL_ACCOUNT") {
    return { bankLabel: "Bank", methodLabel: "Virtual Account" };
  }
  if (code === "E_WALLET") {
    return { bankLabel: "Dompet Elektronik", methodLabel: "Dompet Elektronik" };
  }
  return { bankLabel: "Bank", methodLabel: "Pembayaran" };
}

export function instructionMode(channel: string, methodType?: string): InstructionMode | undefined {
  const code = channel.trim().toUpperCase();
  if (!code) return undefined;
  if (code.startsWith("VA_") || code.startsWith("VA-") || code === "VA") return "va";
  if (code.includes("QRIS")) return "qris";
  if (code.includes("SHOPEEPAY")) return "shopeepay";
  if (code === "DANA" || code === "EWALLET_DANA") return "dana";
  if (
    code.startsWith("EWALLET_") ||
    code === "OVO" ||
    code === "OVO_LINK" ||
    code.includes("LINKAJA") ||
    code.includes("JENIUS") ||
    methodType === "E_WALLET"
  ) {
    return "wallet";
  }
  if (methodType === "VIRTUAL_ACCOUNT" || Object.prototype.hasOwnProperty.call(VA_BANK_NAMES, code)) return "va";
  return undefined;
}

export function resolveInstructionModeFromPayment(
  payment: PaymentResponseDto,
  expectedBillingId: string,
  fallback: InstructionMode,
): PaymentScreenMode {
  if (expectedBillingId && isPaymentSettled(payment, expectedBillingId)) {
    return "checking";
  }
  const rawStatus = (payment.status || "").toUpperCase();
  const txStatus = (payment.transactionStatus || "").toUpperCase();
  if (rawStatus === "FAILED" || txStatus === "FAILURE" || txStatus === "DENY") {
    return "failed";
  }
  if (
    rawStatus === "EXPIRED" ||
    rawStatus === "CANCELLED" ||
    txStatus === "EXPIRE" ||
    txStatus === "CANCEL"
  ) {
    return "expired";
  }
  const pType = (payment.paymentType || "").toUpperCase();
  if (payment.qrCodeUrl || payment.qrString || pType.includes("QRIS")) return "qris";
  if (pType.includes("SHOPEEPAY")) return "shopeepay";
  if (pType === "DANA" || pType === "EWALLET_DANA") return "dana";
  if (payment.vaNumber || pType.includes("VA") || pType.includes("VIRTUAL")) return "va";
  return fallback;
}
