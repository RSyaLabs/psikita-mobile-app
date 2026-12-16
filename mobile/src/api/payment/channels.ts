export function toPaymentInstructionChannelCode(raw: string): string {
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
