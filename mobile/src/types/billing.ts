import type { PractitionerType } from "@/constants/enums";

// PAYMENT & BPJS DTOs

export interface CreateBillingOrderDto {
  orderType: "INITIAL" | "EXTENSION";
  durationMinutes: number;
  payerType: "SELF_PAY" | "BPJS";
  practitionerType?: PractitionerType;
  level?: Record<string, unknown>;
  discountCode?: string;
  gatewayChannel?: string;
  idempotencyKey: string;
}

export interface BillingOrderResponseDto {
  id: string;
  consultationId: string;
  patientId: string;
  payerType: string;
  orderType: string;
  durationMinutes: number;
  grossAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  paymentStatus: string;
  claimStatus?: string;
  gatewayChannel?: unknown;
  paymentId?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BillingOrderPreviewResponseDto {
  consultationId: string;
  orderType: string;
  payerType: string;
  durationMinutes: number;
  currency: string;
  baseAmount: number;
  discountAmount: number;
  discountCode?: string;
  discountEligible: boolean;
  discountIneligibilityReason?: string;
  netAmount: number;
  gatewayChannel?: string;
  estimatedGatewayFee?: number;
  estimatedTotalPayable?: number;
  estimate: boolean;
  estimateExpiresAt: string;
  effectivePolicyVersion: string;
}

export interface PaymentMethodMoneyDto {
  amount: number;
  currency: string;
}

export interface PaymentMethodItemDto {
  key: string;
  name: string;
  iconUrl?: string | null;
  methodType: "VIRTUAL_ACCOUNT" | "QRIS" | "E_WALLET" | "RETAIL" | "CREDIT_CARD" | "OTHER" | string;
  channelCode: string;
  available: boolean;
  providerVerified: boolean;
  fee: PaymentMethodMoneyDto;
  feeLabel?: string;
  feeBearer: "PATIENT" | "MERCHANT" | "INCLUDED";
  totalPayable: PaymentMethodMoneyDto;
  disabledReason?: string | null;
}

export interface PaymentMethodGroupDto {
  groupName: string;
  methodType: string;
  methods: PaymentMethodItemDto[];
}

export interface PaymentMethodsDto {
  schemaVersion: number;
  currency: string;
  baseAmount: PaymentMethodMoneyDto;
  generatedAt: string;
  estimate: boolean;
  groups: PaymentMethodGroupDto[];
}

export interface RequestRefundCaseDto {
  paymentId: string;
  idempotencyKey: string;
}

export interface RefundQuoteDto {
  amount: number;
  currency: string;
  deductions?: number;
  netRefund: number;
}

export interface RefundCaseViewDto {
  schemaVersion: number;
  id: string;
  paymentId: string;
  status:
    | "REQUESTED"
    | "UNDER_REVIEW"
    | "APPROVED"
    | "QUEUED"
    | "PROCESSING"
    | "DELIVERED"
    | "COMPLETED"
    | "FAILED"
    | "RETURNED"
    | "DISPUTED"
    | "CANCELLED"
    | string;
  beneficiaryVerified: boolean;
  earningHold: boolean;
  transferAvailable: boolean;
  disabledReason?: "REFUND_DISABLED" | "REFUND_TRANSFER_UNVERIFIED" | string | null;
  deliveryStatus?: string | null;
  actualTransferFee?: number | null;
  deliveryConfirmedAt?: string | null;
  quote: RefundQuoteDto | null;
  createdAt: string;
  updatedAt: string;
  audit?: unknown[];
}

export interface RefundCaseListDto {
  schemaVersion: number;
  items: RefundCaseViewDto[];
  limit: number;
}

export interface RefundDestinationItemDto {
  type: "BANK" | "E_WALLET";
  code: string;
  name: string;
}

export interface RefundDestinationsDto {
  schemaVersion: number;
  items: RefundDestinationItemDto[];
}

export interface PayoutBankAccountStatusDto {
  status:
    | "NOT_CONFIGURED"
    | "PENDING"
    | "VERIFIED"
    | "BLOCKED"
    | "REJECTED"
    | "REVOKED";
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
  updatedAt?: string;
}

export interface SavePayoutBankAccountDto {
  bankCode: string;
  accountNumber: string;
  accountName: string;
}

export interface CreatePaymentDto {
  methodType: "E_WALLET" | "VIRTUAL_ACCOUNT" | "QRIS";
  channelCode: string;
  contextType: "BILLING_ORDER";
  contextId: string;
  metadata?: Record<string, unknown>;
}

/** Input accepted by the client wrapper; the request DTO is built server-side. */
export interface CreatePaymentInput {
  methodType: CreatePaymentDto["methodType"];
  channelCode: string;
  context: ServerPaymentContext;
  metadata?: Record<string, unknown>;
}

/**
 * Internal handoff for a future server-issued payment context. It is never
 * reconstructed from route parameters or client pricing data.
 */
export interface ServerPaymentContext {
  consultationId: string;
  billingOrderId: string;
}

export interface BpjsEligibilityInput {
  context: ServerPaymentContext;
  memberNumber: string;
}

export type PaymentStatus =
  "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" | "EXPIRED" | "CANCELLED";

export type PaymentTransactionStatus =
  "PENDING" | "SETTLEMENT" | "EXPIRE" | "CANCEL" | "FAILED" | "REFUNDED";

export interface PaymentResponseDto {
  /** Instruksi awal bisa diterima sebelum data transaksi tersedia. */
  id?: string;
  status?: PaymentStatus;
  billingOrderId: string;
  transactionStatus?: PaymentTransactionStatus;
  paymentType?: string;
  grossAmount?: number;
  vaNumber?: string;
  qrCodeUrl?: string;
  qrString?: string;
  paymentUrl?: string;
  expiryTime?: string;
  createdAt?: string;
}

export interface BpjsEligibilityDto {
  accepted: true;
  eligibility: "UNKNOWN" | "ELIGIBLE";
}
