import type { PaymentParams } from "./paymentParams";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCapability } from "@/config/capabilities";
import { usePractitioner, useCreatePayment, usePaymentInvoice, useValidatedServerPaymentContext } from "@/hooks/useApiQueries";
import { PaymentResponseDto } from "@/types/api";
import { resolvePaymentRouteMode, type PaymentScreenMode } from "@/utils/payment-route";
import { instructionMode, type InstructionMode } from "@/features/payment/instructions";

export function usePaymentState({
  params,
  consultationId,
}: PaymentParams) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const initialMode = resolvePaymentRouteMode(undefined, Array.isArray(params.mode) ? params.mode[0] : params.mode);
  const method = Array.isArray(params.method)
    ? params.method[0]
    : params.method || "";
  const channelCode = Array.isArray(params.channelCode)
    ? params.channelCode[0]
    : params.channelCode || "";


  const paymentContextQuery = useValidatedServerPaymentContext(consultationId,
    params.holdExpiresAt != null || params.orderType === "FOLLOW_UP" ? "FOLLOW_UP"
      : params.orderType === "EXTENSION" ? "EXTENSION" : undefined);
  const practitioner = usePractitioner(paymentContextQuery.practitionerId);
  const doctorName = practitioner.data?.fullName || "Nama belum tersedia";
  const serverContext = params.billingOrderId &&
    params.billingOrderId === paymentContextQuery.context?.billingOrderId
    ? paymentContextQuery.context
    : undefined;

  // Screen View Mode
  const [activeMode, setActiveMode] = useState<PaymentScreenMode>(() => {
    if (initialMode && initialMode !== "invoice") return initialMode;
    return instructionMode(channelCode || method) ?? "va";
  });

  useEffect(() => {
    if (initialMode && initialMode !== "invoice") {
      setActiveMode(initialMode);
    }
  }, [initialMode]);

  const [paymentResult, setPaymentResult] = useState<PaymentResponseDto | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [serverReason, setServerReason] = useState<string | undefined>(undefined);
  const [lastInstructionMode, setLastInstructionMode] = useState<
    InstructionMode
  >(() => {
    const modeVal = initialMode;
    if (
      modeVal === "va" ||
      modeVal === "qris" ||
      modeVal === "shopeepay" ||
      modeVal === "wallet" || modeVal === "dana"
    ) {
      return modeVal;
    }
    return instructionMode(channelCode || method) ?? "va";
  });
  const billingOrder = paymentContextQuery.billingOrder;
  const paymentId = billingOrder?.paymentId || paymentResult?.id;
  const paymentInvoiceQuery = usePaymentInvoice(
    activeMode === "invoice" && serverContext ? paymentId : undefined,
  );

  const createPaymentMutation = useCreatePayment();
  const paymentCapability = getCapability("payment");
  const isMountedRef = useRef(true);
  const createInitiatedRef = useRef(false);
  const checkInFlightRef = useRef(false);

  const totalAmount = billingOrder?.totalAmount;
  const isBillingOrderPaid = billingOrder?.paymentStatus === "PAID";
  const canShowInvoice = Boolean(serverContext && isBillingOrderPaid &&
    (!paymentResult?.id || !billingOrder?.paymentId || paymentResult.id === billingOrder.paymentId));
  const isBillingOrderExpired = Boolean(
    (billingOrder?.paymentStatus === "PENDING" && Date.parse(billingOrder.expiresAt ?? "") <= Date.now()) ||
    (billingOrder?.orderType === "FOLLOW_UP" && !isBillingOrderPaid &&
      !(Date.parse(params.holdExpiresAt ?? "") > Date.now())) ||
    billingOrder?.paymentStatus === "EXPIRED" ||
      billingOrder?.paymentStatus === "FAILED" ||
      billingOrder?.paymentStatus === "CANCELLED",
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return {
    consultationId,
    router,
    queryClient,
    doctorName,
    method,
    channelCode,
    paymentContextQuery,
    serverContext,
    activeMode,
    setActiveMode,
    paymentResult,
    setPaymentResult,
    isCheckingStatus,
    setIsCheckingStatus,
    serverReason,
    setServerReason,
    lastInstructionMode,
    setLastInstructionMode,
    paymentInvoiceQuery,
    createPaymentMutation,
    paymentCapability,
    isMountedRef,
    createInitiatedRef,
    checkInFlightRef,
    billingOrder,
    totalAmount,
    isBillingOrderPaid,
    canShowInvoice,
    isBillingOrderExpired,
  };
}
