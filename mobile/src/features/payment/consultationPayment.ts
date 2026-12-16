interface SessionOrder {
  consultationId: string;
  orderType: string;
  paymentStatus: string;
}

export function isConsultationPaidByOrder(
  consultationId?: string,
  order?: SessionOrder | null,
): boolean {
  return Boolean(consultationId && order?.consultationId === consultationId &&
    (order.orderType === "INITIAL" || order.orderType === "FOLLOW_UP") &&
    order.paymentStatus === "PAID");
}
