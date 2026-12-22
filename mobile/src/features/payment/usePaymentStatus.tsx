import type { PaymentParams } from "./paymentParams";
import { usePaymentPolling } from "@/features/payment/hooks/usePaymentPolling";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useCallback, useRef } from "react";
import { Alert } from "react-native";
import { haptics } from "@/utils/haptics";
import { paymentService, isPaymentSettled } from "@/api/payment.service";
import { queryKeys } from "@/hooks/useQueryKeys";
import { usePaymentCreation } from "./usePaymentCreation";

export function usePaymentStatus({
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
    paymentInvoiceQuery,
    isMountedRef,
    checkInFlightRef,
    billingOrder,
    totalAmount,
    isBillingOrderPaid,
    canShowInvoice,
    isBillingOrderExpired,
  } = usePaymentCreation({params, consultationId});
  const invalidatePaidState = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
    queryClient.invalidateQueries({ queryKey: queryKeys.followUps.all });
  }, [queryClient]);

  const lastGatewaySync = useRef<{ id: string; time: number }>();
  const handleCheckStatus = useCallback(async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    if (!serverContext) {
      if (!silent) {
        haptics.error();
        Alert.alert(
          "Pembayaran Belum Dibuat",
          "Petunjuk pembayaran belum tersedia. Buka kembali rincian tagihan.",
        );
      }
      return;
    }

    if (checkInFlightRef.current) return;
    checkInFlightRef.current = true;
    if (!silent) {
      setIsCheckingStatus(true);
      haptics.medium();
    }

    try {
      const initialPaymentId = paymentResult?.id || billingOrder?.paymentId || undefined;

      // Refetch the authoritative order into the same cache that drives the invoice.
      const current = await paymentContextQuery.refetch();
      if (!isMountedRef.current) return;
      if (!current.isSuccess) throw current.error;
      const latestOrder = current.data;
      if (!latestOrder || latestOrder.id !== serverContext.billingOrderId ||
          latestOrder.consultationId !== consultationId ||
          latestOrder.orderType !== billingOrder?.orderType ||
          latestOrder.totalAmount !== billingOrder?.totalAmount ||
          (initialPaymentId && latestOrder.paymentId && initialPaymentId !== latestOrder.paymentId)) {
        setServerReason("Tagihan berubah. Buka kembali rincian pembayaran.");
        setActiveMode("failed");
        return;
      }

      if (latestOrder.paymentStatus === "PAID") {
        haptics.success();
        invalidatePaidState();
        setActiveMode("invoice");
        return;
      }
      if (latestOrder.paymentStatus === "FAILED" || latestOrder.paymentStatus === "CANCELLED") {
        setServerReason("Pembayaran gagal atau dibatalkan. Periksa kembali tagihan Anda.");
        setActiveMode("failed");
        return;
      }

      const targetPaymentId = latestOrder.paymentId || initialPaymentId;
      if (!targetPaymentId) {
        if (latestOrder.paymentStatus === "EXPIRED") {
          setActiveMode("expired");
        } else if (!silent) {
          Alert.alert("Menunggu pembayaran", "Transaksi belum tersedia. Periksa kembali sebentar lagi.");
        }
        return;
      }
      const waitForConfirmation = () => {
        setActiveMode("checking");
        if (!silent) Alert.alert("Pembayaran diterima", "Menunggu konfirmasi tagihan. Tidak perlu membayar lagi.");
      };
      if (isPaymentSettled(paymentResult, latestOrder.id)) {
        waitForConfirmation();
        return;
      }
      // While instructions are visible, observe the order without asking the
      // gateway to reconcile a transaction the patient may not have paid yet.
      if (silent && activeMode !== "checking" && activeMode !== "expired" && latestOrder.paymentStatus !== "EXPIRED") return;
      const last = lastGatewaySync.current;
      if (silent && last?.id === targetPaymentId && Date.now() - last.time < 30000) return;
      lastGatewaySync.current = { id: targetPaymentId, time: Date.now() };
      const updated = await paymentService.syncPaymentStatus(
        targetPaymentId,
        serverContext.billingOrderId,
      );
      if (!isMountedRef.current) return;
      setPaymentResult(updated);

      if (isPaymentSettled(updated, serverContext.billingOrderId)) {
        waitForConfirmation();
      } else if (updated.status === "FAILED" || updated.status === "CANCELLED") {
        haptics.error();
        setServerReason("Transaksi pembayaran dibatalkan atau gagal diproses.");
        setActiveMode("failed");
      } else if (
        updated.status === "EXPIRED" ||
        updated.transactionStatus === "EXPIRE" ||
        latestOrder?.paymentStatus === "EXPIRED"
      ) {
        haptics.error();
        setActiveMode("expired");
      } else if (!silent) {
        Alert.alert(
          "Menunggu Pembayaran",
          "Pembayaran belum dikonfirmasi. Jika sudah membayar, tunggu sebentar lalu periksa kembali.",
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || silent) return;
      haptics.error();
      const message =
        actionErrorMessage(err, "Gagal memeriksa status pembayaran. Silakan coba lagi.");
      setServerReason(message);
      Alert.alert("Gagal Memeriksa Status", message);
    } finally {
      checkInFlightRef.current = false;
      if (isMountedRef.current) {
        setIsCheckingStatus(false);
      }
    }
  }, [
    activeMode,
    billingOrder?.paymentId,
    billingOrder?.orderType,
    billingOrder?.totalAmount,
    consultationId,
    invalidatePaidState,
    paymentContextQuery.refetch,
    paymentResult,
    serverContext,
  ]);

  const showingInstructions = activeMode === "va" || activeMode === "qris" ||
    activeMode === "wallet" || activeMode === "shopeepay" || activeMode === "dana";
  const watchingOrder = showingInstructions && !isBillingOrderExpired &&
    paymentResult && paymentResult.billingOrderId === serverContext?.billingOrderId;
  usePaymentPolling(
    activeMode === "checking" || watchingOrder ||
      (activeMode === "expired" && billingOrder?.paymentStatus === "PENDING") ? serverContext?.billingOrderId : undefined,
    handleCheckStatus,
  );

  return {
    consultationId,
    router,
    doctorName,
    method,
    channelCode,
    paymentContextQuery,
    serverContext,
    activeMode,
    setActiveMode,
    paymentResult,
    isCheckingStatus,
    serverReason,
    setServerReason,
    lastInstructionMode,
    paymentInvoiceQuery,
    billingOrder,
    totalAmount,
    isBillingOrderPaid,
    canShowInvoice,
    isBillingOrderExpired,
    handleCheckStatus,
  };
}
