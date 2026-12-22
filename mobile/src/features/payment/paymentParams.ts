export interface PaymentParams {
  params: {
    method?: string;
    mode?: string;
    channelCode?: string;
    billingOrderId?: string;
    orderType?: string;
    holdExpiresAt?: string;
  };
  consultationId?: string;
}

// A gateway instruction may outlive the slot or the associated billing order.
export function earliestPaymentExpiry(...deadlines: (string | null | undefined)[]) {
  const earliest = Math.min(...deadlines.map(value => Date.parse(value ?? "")).filter(Number.isFinite));
  return Number.isFinite(earliest) ? new Date(earliest).toISOString() : undefined;
}

// A billing expiry alone cannot prove that the practitioner slot is still held.
export function followUpDeadline(hold?: string, billing?: string | null) {
  const deadline = Date.parse(hold ?? "");
  return billing == null ? deadline : Math.min(deadline, Date.parse(billing));
}
