export type PaymentScreenMode =
  | "va"
  | "qris"
  | "wallet"
  | "shopeepay"
  | "dana"
  | "checking"
  | "invoice"
  | "failed"
  | "expired";

const paymentScreenModes = new Set<PaymentScreenMode>([
  "va",
  "qris",
  "wallet",
  "shopeepay",
  "dana",
  "checking",
  "invoice",
  "failed",
  "expired",
]);

export function resolvePaymentRouteMode(
  status?: string,
  mode?: string,
): PaymentScreenMode | undefined {
  if (status === "checking" || status === "success") return "checking";
  if (status === "failed") return "failed";
  if (status === "expired") return "expired";
  if (mode === "invoice") return "checking";
  return mode && paymentScreenModes.has(mode as PaymentScreenMode)
    ? (mode as PaymentScreenMode)
    : undefined;
}
