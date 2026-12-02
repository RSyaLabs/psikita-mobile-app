import type {
  PaymentMethodGroupDto,
  PaymentResponseDto,
} from "@/types/api";

const DUITKU_SANDBOX_CHECKOUT_BASE =
  "https://sandbox.duitku.com/topup/topupdirectv2.aspx";

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

/**
 * Computes CRC-16/CCITT-FALSE checksum (polynomial 0x1021, init 0xFFFF)
 * required by tag 63 in EMVCo QRIS payloads.
 */
function crc16CcittFalse(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Generates a structurally valid EMVCo QRIS payload string for sandbox/simulation
 * rendering so SVG QR matrices scan cleanly without hitting live Duitku.
 */
export function buildSandboxQrisEmvString(
  amount: number,
  referenceId: string = "SERAPHANY-SIM",
): string {
  const normalizedAmount = Math.max(1000, Math.round(amount || 150000));
  const cleanRef = referenceId.replace(/[^A-Za-z0-9-]/g, "").slice(0, 20) || "SERAPHANYSIM";
  const merchantAccount = [
    tlv("00", "ID.CO.QRIS.WWW"),
    tlv("01", "936009143000000001"),
    tlv("02", "ID2026000000001"),
    tlv("03", "UMI"),
  ].join("");
  const additionalData = tlv("01", cleanRef);

  const bodyWithoutCrc =
    [
      tlv("00", "01"),
      tlv("01", "12"),
      tlv("26", merchantAccount),
      tlv("52", "8099"),
      tlv("53", "360"),
      tlv("54", String(normalizedAmount)),
      tlv("58", "ID"),
      tlv("59", "SERAPHANY SANDBOX"),
      tlv("60", "JAKARTA"),
      tlv("61", "12190"),
      tlv("62", additionalData),
    ].join("") + "6304";

  return `${bodyWithoutCrc}${crc16CcittFalse(bodyWithoutCrc)}`;
}

/**
 * Sandbox payment method catalog aligned with Duitku QRIS and E-Money API docs
 * for end-to-end simulation when live Duitku credentials are disabled.
 */
export function buildSimulationPaymentMethodGroups(
  baseAmount: number,
): PaymentMethodGroupDto[] {
  const safeBase = Math.max(0, Math.round(baseAmount || 150000));
  const qrisFee = 1050;
  const ewalletFee = 1500;
  const vaFee = 4000;

  return [
    {
      groupName: "QRIS (Simulator / E-Wallet)",
      methodType: "QRIS",
      methods: [
        {
          key: "QRIS_SHOPEEPAY",
          name: "QRIS ShopeePay (Simulasi)",
          methodType: "QRIS",
          channelCode: "QRIS_SHOPEEPAY",
          available: true,
          providerVerified: true,
          fee: { amount: qrisFee, currency: "IDR" },
          feeBearer: "PATIENT",
          totalPayable: { amount: safeBase + qrisFee, currency: "IDR" },
          disabledReason: null,
        },
        {
          key: "QRIS_NUSAPAY",
          name: "QRIS Nusapay (Simulasi)",
          methodType: "QRIS",
          channelCode: "QRIS_NUSAPAY",
          available: true,
          providerVerified: true,
          fee: { amount: qrisFee, currency: "IDR" },
          feeBearer: "PATIENT",
          totalPayable: { amount: safeBase + qrisFee, currency: "IDR" },
          disabledReason: null,
        },
        {
          key: "QRIS_NOBU",
          name: "QRIS Nobu (Simulasi)",
          methodType: "QRIS",
          channelCode: "QRIS_NOBU",
          available: true,
          providerVerified: true,
          fee: { amount: 0, currency: "IDR" },
          feeBearer: "INCLUDED",
          totalPayable: { amount: safeBase, currency: "IDR" },
          disabledReason: null,
        },
      ],
    },
    {
      groupName: "E-Money (App Redirect)",
      methodType: "E_WALLET",
      methods: [
        {
          key: "SHOPEEPAY",
          name: "ShopeePay (E-Money)",
          methodType: "E_WALLET",
          channelCode: "SHOPEEPAY",
          available: true,
          providerVerified: true,
          fee: { amount: ewalletFee, currency: "IDR" },
          feeBearer: "PATIENT",
          totalPayable: { amount: safeBase + ewalletFee, currency: "IDR" },
          disabledReason: null,
        },
        {
          key: "DANA",
          name: "DANA (E-Money)",
          methodType: "E_WALLET",
          channelCode: "DANA",
          available: true,
          providerVerified: true,
          fee: { amount: ewalletFee, currency: "IDR" },
          feeBearer: "PATIENT",
          totalPayable: { amount: safeBase + ewalletFee, currency: "IDR" },
          disabledReason: null,
        },
      ],
    },
    {
      groupName: "Virtual Account",
      methodType: "VIRTUAL_ACCOUNT",
      methods: [
        {
          key: "VA_BCA",
          name: "BCA Virtual Account",
          methodType: "VIRTUAL_ACCOUNT",
          channelCode: "BCA",
          available: true,
          providerVerified: true,
          fee: { amount: vaFee, currency: "IDR" },
          feeBearer: "PATIENT",
          totalPayable: { amount: safeBase + vaFee, currency: "IDR" },
          disabledReason: null,
        },
        {
          key: "VA_MANDIRI",
          name: "Mandiri Virtual Account",
          methodType: "VIRTUAL_ACCOUNT",
          channelCode: "MANDIRI",
          available: true,
          providerVerified: true,
          fee: { amount: vaFee, currency: "IDR" },
          feeBearer: "PATIENT",
          totalPayable: { amount: safeBase + vaFee, currency: "IDR" },
          disabledReason: null,
        },
      ],
    },
  ];
}

export interface SimulationPaymentInput {
  billingOrderId?: string;
  methodType: "VIRTUAL_ACCOUNT" | "QRIS" | "E_WALLET";
  channelCode: string;
  amount: number;
  settled?: boolean;
}

/**
 * Builds a deterministic simulated PaymentResponseDto with real EMVCo QRIS
 * payload, E-Money checkout URL, or Virtual Account number.
 */
export function buildSimulationPaymentResult({
  billingOrderId = "SIM-ORDER-01",
  methodType,
  channelCode,
  amount,
  settled = false,
}: SimulationPaymentInput): PaymentResponseDto {
  const now = new Date();
  const expiry = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const safeRef = `SIM-${channelCode.replace(/[^A-Za-z0-9]/g, "")}-${billingOrderId.slice(-6)}`;
  const status: PaymentResponseDto["status"] = settled ? "SUCCESS" : "PENDING";
  const transactionStatus: PaymentResponseDto["transactionStatus"] = settled
    ? "SETTLEMENT"
    : "PENDING";

  return {
    id: `pay-sim-${billingOrderId.slice(-8)}`,
    billingOrderId,
    paymentType: channelCode,
    transactionStatus,
    status,
    grossAmount: Math.max(0, Math.round(amount || 150000)),
    qrCodeUrl:
      methodType === "QRIS"
        ? buildSandboxQrisEmvString(amount, safeRef)
        : undefined,
    paymentUrl:
      methodType === "E_WALLET"
        ? `${DUITKU_SANDBOX_CHECKOUT_BASE}?ref=${encodeURIComponent(safeRef)}`
        : undefined,
    vaNumber:
      methodType === "VIRTUAL_ACCOUNT" ? "8277 0812 3456 7890" : undefined,
    expiryTime: expiry.toISOString(),
    createdAt: now.toISOString(),
  };
}
