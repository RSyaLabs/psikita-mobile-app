import React, { useCallback } from "react";
import { BackHandler } from "react-native";
import type { PaymentParams } from "./paymentParams";
import { extractBillingGatewayChannelCode } from "@/api/payment.service";
import { resolvePaymentChannelDisplay } from "./instructions";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  exitToSafePatientRoute,
  safeNavigateBack,
  useOptionalNavigationRoutes,
} from "@/utils/navigation";
import { ROUTES } from "@/constants/routes";
import {
  PaymentInstructionVA,
  PaymentInstructionQRIS,
  PaymentInstructionEwallet,
  PaymentStatusChecking,
  PaymentInvoiceView,
  PaymentFailedView,
  PaymentExpiredView,
} from "@/components/patient/payment";
import { usePaymentInstructions } from "./usePaymentInstructions";

export default function PaymentRegularScreen() {
  const params = useLocalSearchParams<{
    consultationId?: string;
    billingOrderId?: string;
    orderType?: string;
    holdExpiresAt?: string;
    method?: string;
    mode?: string;
    channelCode?: string;
  }>();

  const consultationId = Array.isArray(params.consultationId)
    ? params.consultationId[0]
    : params.consultationId;
  return (
    <PaymentSession
      key={JSON.stringify([consultationId, params.billingOrderId])}
      params={params}
      consultationId={consultationId}
    />
  );
}

function PaymentSession({
  params,
  consultationId,
}: PaymentParams) {
  const {
    router,
    doctorName,
    paymentContextQuery,
    serverContext,
    activeMode,
    setActiveMode,
    paymentResult,
    isCheckingStatus,
    serverReason,
    lastInstructionMode,
    paymentInvoiceQuery,
    billingOrder,
    totalAmount,
    isBillingOrderPaid,
    canShowInvoice,
    handleCheckStatus,
    handleBackToCheckout,
    handleProceedToChatRoom,
    hostedVaUrl,
    openHostedVa,
    vaNumberDisplay,
    deadlineDisplay,
    deadlineMs,
    isInstructionReady,
    handleCountdownExpire,
    handlePaidAction,
    handleOpenEwalletApp,
    channelDisplay,
  } = usePaymentInstructions({params, consultationId});
  const navigationRoutes = useOptionalNavigationRoutes();
  const exitPaidHistory = useCallback(() => {
    exitToSafePatientRoute(
      router,
      navigationRoutes,
      ROUTES.PATIENT.HISTORY,
      { clearPaymentStack: true, rootAnchor: ROUTES.PATIENT.DASHBOARD },
    );
  }, [navigationRoutes, router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (billingOrder?.orderType === "FOLLOW_UP" && (activeMode === "failed" || activeMode === "expired" || activeMode === "invoice")) {
          exitToSafePatientRoute(
            router,
            navigationRoutes,
            { pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } },
            { clearPaymentStack: true, rootAnchor: ROUTES.PATIENT.DASHBOARD },
          );
          return true;
        }
        if (activeMode === "invoice") {
          exitPaidHistory();
          return true;
        }
        if (activeMode === "checking") {
          if (isBillingOrderPaid) {
            exitPaidHistory();
          } else {
            setActiveMode(lastInstructionMode);
          }
          return true;
        }
        handleBackToCheckout();
        return true;
      });
      return () => sub.remove();
    }, [activeMode, billingOrder?.orderType, exitPaidHistory, handleBackToCheckout, isBillingOrderPaid, lastInstructionMode, navigationRoutes, router, setActiveMode]),
  );

  const invoice = paymentInvoiceQuery.data;
  if (!serverContext || !billingOrder || totalAmount == null ||
      (activeMode === "invoice" && !canShowInvoice) ||
      (paymentResult && (paymentResult.billingOrderId !== billingOrder.id ||
        (paymentResult.id && billingOrder.paymentId && paymentResult.id !== billingOrder.paymentId)))) {
    const back = () => safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
    if (paymentContextQuery.isLoading && consultationId) {
      return <LoadingState fullScreen onBack={back} label="Memuat tagihan" />;
    }
    return (
      <ErrorState
        fullScreen
        onBack={back}
        label="Tagihan belum tersedia atau sudah berubah."
        retryLabel="Buka daftar sesi"
        onRetry={exitPaidHistory}
      />
    );
  }

  const transaction = paymentResult?.id && (!billingOrder.paymentId || paymentResult.id === billingOrder.paymentId)
    ? paymentResult
    : undefined;
  const paymentStatus = transaction?.status;
  const confirmedFailure = billingOrder.paymentStatus === "FAILED" || billingOrder.paymentStatus === "CANCELLED" ||
    (billingOrder.paymentStatus === "PENDING" && (paymentStatus === "FAILED" || paymentStatus === "CANCELLED"));
  const failedMethod = [
    extractBillingGatewayChannelCode(billingOrder.gatewayChannel),
    transaction?.paymentType,
  ].map(code => resolvePaymentChannelDisplay(code).methodLabel)
    .find(label => label !== "Pembayaran");

  const openSchedule = () => router.dismissTo({
    pathname: ROUTES.PATIENT.HISTORY,
    params: { step: "upcoming" },
  });
  if (billingOrder.orderType === "FOLLOW_UP" && activeMode === "expired") {
    return (
      <ErrorState
        fullScreen
        label="Waktu pembayaran habis"
        description={serverReason || "Periksa jadwal untuk melihat status slot dan pilihan yang tersedia."}
        onBack={openSchedule}
        retryLabel="Lihat jadwal"
        onRetry={openSchedule}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Screen 34: Virtual Account Instruction */}
      {activeMode === "va" && (
        <PaymentInstructionVA
          bankName={channelDisplay.bankLabel}
          vaNumber={vaNumberDisplay}
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          deadlineMs={deadlineMs}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onOpenHostedCheckout={hostedVaUrl ? openHostedVa : undefined}
          instructionError={serverReason}
          onPaid={handlePaidAction}
          onChangeMethod={handleBackToCheckout}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 35: QRIS Instruction */}
      {activeMode === "qris" && (
        <PaymentInstructionQRIS
          amount={paymentResult?.grossAmount ?? totalAmount}
          qrCodeUrl={paymentResult?.qrCodeUrl}
          qrString={paymentResult?.qrString}
          deadlineText={deadlineDisplay}
          deadlineMs={deadlineMs}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onPaid={handlePaidAction}
          onChangeMethod={handleBackToCheckout}
          onBack={handleBackToCheckout}
        />
      )}

      {(activeMode === "wallet" || activeMode === "shopeepay" || activeMode === "dana") && (
        <PaymentInstructionEwallet
          walletName={channelDisplay.methodLabel}
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          deadlineMs={deadlineMs}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onOpenApp={() => void handleOpenEwalletApp(channelDisplay.methodLabel)}
          onChangeWallet={handleBackToCheckout}
          onPaid={handlePaidAction}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 39: Status Pembayaran (Sedang memeriksa pembayaran Anda) */}
      {(activeMode === "checking" || (activeMode === "invoice" && !canShowInvoice)) && (
        <PaymentStatusChecking
          onBack={() => {
            if (isBillingOrderPaid) {
              exitPaidHistory();
            } else {
              setActiveMode(lastInstructionMode);
            }
          }}
          onCheckStatus={handleCheckStatus}
          onViewInstructions={() => setActiveMode(lastInstructionMode)}
          isChecking={isCheckingStatus}
        />
      )}

      {/* Screen 40: Invoice */}
      {activeMode === "invoice" && canShowInvoice && (
        <PaymentInvoiceView
          invoiceNumber={invoice?.invoiceNumber}
          dateText={invoice ? new Date(invoice.paidAt ?? invoice.issuedAt).toLocaleString("id-ID") : undefined}
          doctorName={doctorName}
          paymentMethodName={
            invoice?.paymentMethod.channel
              ? resolvePaymentChannelDisplay(invoice.paymentMethod.channel).methodLabel
              : channelDisplay.methodLabel
          }
          status={invoice?.status ?? (isBillingOrderPaid ? "SUCCESS" : paymentResult?.transactionStatus)}
          serviceFee={invoice?.breakdown.subtotal ?? billingOrder.grossAmount}
          discount={invoice?.breakdown.discountAmount ?? billingOrder.discountAmount}
          coverage={invoice?.breakdown.bpjsCoveredAmount}
          adminFee={invoice ? invoice.breakdown.serviceFee + invoice.breakdown.otherFee : undefined}
          total={invoice?.breakdown.totalAmount ?? totalAmount}
          onBack={exitPaidHistory}
          onProceedToChat={handleProceedToChatRoom}
          proceedLabel={billingOrder?.orderType === "FOLLOW_UP" ? "Lihat Jadwal" : paymentContextQuery.consultationStatus === "FINISHED" ? "Lihat Hasil Sesi" : undefined}
        />
      )}

      {/* Screen 41: Pembayaran Tidak Berhasil */}
      {activeMode === "failed" && (
        <PaymentFailedView
          confirmedFailure={confirmedFailure}
          amount={transaction?.grossAmount ?? totalAmount}
          methodName={failedMethod}
          serverReason={serverReason}
          paymentId={paymentResult?.id || billingOrder.paymentId || undefined}
          onOpenHelp={() => router.push(ROUTES.PATIENT.HELP)}
          onViewSchedule={billingOrder.orderType === "FOLLOW_UP" ? openSchedule : undefined}
          onSelectOtherMethod={handleBackToCheckout}
          onCheckStatus={handleCheckStatus}
        />
      )}

      {/* Screen 42: Pembayaran Kedaluwarsa */}
      {activeMode === "expired" && (
        <PaymentExpiredView
          onBackToCheckout={() => {
            if (!consultationId) {
              exitPaidHistory();
              return;
            }
            if (billingOrder.orderType === "EXTENSION") {
              router.replace({ pathname: ROUTES.PATIENT.OVERTIME_MODAL, params: { consultationId } });
              return;
            }
            router.replace({ pathname: ROUTES.PATIENT.CHECKOUT, params: { consultationId } });
          }}
          onCheckStatus={handleCheckStatus}
        />
      )}
    </SafeAreaView>
  );
}
