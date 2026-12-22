import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "@react-navigation/native";
import { followUpService } from "@/api/followup.service";
import { followUpDeadline } from "./paymentParams";
import type { PaymentParams } from "./paymentParams";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useCallback, useEffect } from "react";
import { ApiError } from "@/api/client";
import { extractBillingGatewayChannelCode, paymentService, isPaymentSettled } from "@/api/payment.service";
import { resolveInstructionModeFromPayment, type InstructionMode } from "@/features/payment/instructions";
import { usePaymentState } from "./usePaymentState";

export function usePaymentCreation({
  params,
  consultationId,
}: PaymentParams) {
  const {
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
  } = usePaymentState({params, consultationId});
  const focused = useIsFocused();
  const verifyHold = billingOrder?.orderType === "FOLLOW_UP" && billingOrder.paymentStatus === "PENDING";
  const hold = useQuery({
    queryKey: ["follow-up-payment-slot", consultationId, serverContext?.billingOrderId],
    enabled: focused && verifyHold && Boolean(serverContext && consultationId),
    queryFn: ({ signal }) => followUpService.getBookedSlot(consultationId!, signal),
    refetchOnMount: "always",
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const resumeExistingPayment = useCallback(
    async (
      existingPaymentId: string,
      targetBillingOrderId: string,
      fallbackMode: InstructionMode,
    ): Promise<boolean> => {
      try {
        const existing = await paymentService.getPaymentStatus(
          existingPaymentId,
          targetBillingOrderId,
        );
        if (!isMountedRef.current) return true;
        setPaymentResult(existing);
        setServerReason(undefined);
        const resolved = resolveInstructionModeFromPayment(existing, targetBillingOrderId, fallbackMode);
        setActiveMode(resolved);
        return true;
      } catch {
        return false;
      }
    },
    [],
  );

  const handleCreatePayment = async (
    targetMethodType: "VIRTUAL_ACCOUNT" | "QRIS" | "E_WALLET",
    targetChannel: string,
    fallbackMode: InstructionMode,
  ) => {
    if (!serverContext || paymentCapability !== "live") return;
    try {
      const payment = await createPaymentMutation.mutateAsync({
        methodType: targetMethodType,
        channelCode: targetChannel,
        context: serverContext,
      });
      if (!isMountedRef.current) return;
      setPaymentResult(payment);
      if (consultationId) {
        queryClient.invalidateQueries({ queryKey: ["billingOrder", "current", consultationId] });
      }

      if (isPaymentSettled(payment, serverContext.billingOrderId)) {
        setActiveMode("checking");
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const isConflict =
        (err instanceof ApiError && err.statusCode === 409) ||
        (err instanceof Error &&
          err.message.toLowerCase().includes("already"));
      if (isConflict && consultationId) {
        try {
          const latestOrder = await paymentService.getCurrentBillingOrder(
            consultationId,
            { forceRefresh: true, orderType: billingOrder?.orderType === "FOLLOW_UP" || billingOrder?.orderType === "EXTENSION"
              ? billingOrder.orderType : undefined },
          );
          if (latestOrder?.id === serverContext.billingOrderId && latestOrder.paymentId) {
            const resumed = await resumeExistingPayment(
              latestOrder.paymentId,
              latestOrder.id,
              fallbackMode,
            );
            if (resumed || !isMountedRef.current) return;
          }
        } catch {
          // Fall through to failed screen if recovery lookup fails
        }
      }
      setServerReason(actionErrorMessage(err, "Pembayaran belum dapat diproses saat ini."));
      setActiveMode("failed");
    }
  };

  useEffect(() => {
    if (
      paymentResult ||
      createInitiatedRef.current
    ) {
      return;
    }
    if (
      activeMode === "va" ||
      activeMode === "qris" ||
      activeMode === "shopeepay" ||
      activeMode === "wallet" || activeMode === "dana"
    ) {
      setLastInstructionMode(activeMode);
      const targetType =
        activeMode === "qris"
          ? "QRIS"
          : activeMode === "va"
            ? "VIRTUAL_ACCOUNT"
            : "E_WALLET";
      const targetChan = channelCode;

      if (!focused || !serverContext || paymentContextQuery.isFetching) {
        return;
      }
      if (isBillingOrderPaid) {
        createInitiatedRef.current = true;
        const existingPaymentId = billingOrder?.paymentId;
        if (existingPaymentId) {
          void paymentService
            .getPaymentStatus(existingPaymentId, serverContext.billingOrderId)
            .then((existing) => {
              if (isMountedRef.current) setPaymentResult(existing);
            })
            .catch(() => {});
        }
        setActiveMode("invoice");
        return;
      }
      if (params.holdExpiresAt != null && billingOrder?.orderType !== "FOLLOW_UP") {
        setServerReason("Tagihan tidak sesuai dengan jadwal yang dipilih.");
        setActiveMode("failed");
        return;
      }
      if (verifyHold && billingOrder) {
        if (hold.isPending || hold.isFetching) return;
        const slot = hold.data;
        const deadline = followUpDeadline(params.holdExpiresAt, billingOrder.expiresAt);
        const channel = extractBillingGatewayChannelCode(billingOrder.gatewayChannel);
        if (hold.isError || !slot || slot.requiresAdminReview ||
            slot.durationMinutes !== billingOrder.durationMinutes ||
            paymentContextQuery.consultationStatus === "CANCELLED" ||
            (channel && channel !== targetChan) ||
            (slot.holdExpiresAt && deadline > Date.parse(slot.holdExpiresAt))) {
          setServerReason(hold.isError ? "Status jadwal belum bisa diperiksa. Buka kembali jadwal Anda."
            : "Jadwal atau tagihan telah berubah. Periksa kembali sebelum membayar.");
          setActiveMode("failed");
          return;
        }
        if (!(deadline > Date.now())) {
          setActiveMode("expired");
          return;
        }
      }
      if (isBillingOrderExpired) {
        createInitiatedRef.current = true;
        setActiveMode("expired");
        return;
      }
      createInitiatedRef.current = true;
      if (billingOrder?.paymentId) {
        void (async () => {
          const resumed = await resumeExistingPayment(
            billingOrder.paymentId!,
            serverContext.billingOrderId,
            activeMode,
          );
          if (!resumed && isMountedRef.current) {
            setServerReason("Transaksi sudah dibuat. Periksa kembali status pembayaran.");
            setActiveMode("failed");
          }
        })();
        return;
      }
      if (billingOrder?.payerType !== "SELF_PAY" || billingOrder.paymentStatus !== "PENDING") {
        setServerReason("Tagihan ini belum bisa dibayar. Periksa kembali rincian tagihan.");
        setActiveMode("failed");
        return;
      }
      if (!targetChan) {
        setServerReason("Pilih metode pembayaran dari halaman pembayaran.");
        setActiveMode("failed");
        return;
      }
      void handleCreatePayment(targetType, targetChan, activeMode);
    }
  }, [
    focused, verifyHold, hold.data, hold.isPending, hold.isFetching, hold.isError,
    params.holdExpiresAt, billingOrder, paymentContextQuery.consultationStatus,
    serverContext,
    paymentContextQuery.isFetching,
    isBillingOrderPaid,
    isBillingOrderExpired,
    billingOrder?.paymentId,
    consultationId,
    paymentResult,
    activeMode,
    channelCode,
    resumeExistingPayment,
  ]);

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
    paymentInvoiceQuery,
    isMountedRef,
    checkInFlightRef,
    billingOrder,
    totalAmount,
    isBillingOrderPaid,
    canShowInvoice,
    isBillingOrderExpired,
  };
}
