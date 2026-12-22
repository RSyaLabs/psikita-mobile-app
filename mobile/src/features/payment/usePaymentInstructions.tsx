import { earliestPaymentExpiry } from "./paymentParams";
import type { PaymentParams } from "./paymentParams";
import { Alert, Linking } from "react-native";
import { haptics } from "@/utils/haptics";
import {
  navigateClearingPaymentStack,
  useOptionalNavigationRoutes,
} from "@/utils/navigation";
import { API_BASE_URL } from "@/api/client";
import { getTrustedDuitkuCheckoutUrl } from "@/utils/payment-url";
import { ROUTES } from "@/constants/routes";
import { extractBillingGatewayChannelCode } from "@/api/payment.service";
import { resolvePaymentChannelDisplay } from "@/features/payment/instructions";
import { usePaymentStatus } from "./usePaymentStatus";

export function usePaymentInstructions({
  params,
  consultationId,
}: PaymentParams) {
  const {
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
  } = usePaymentStatus({params, consultationId});
  const navigationRoutes = useOptionalNavigationRoutes();
  const handleBackToCheckout = () => {
    if (!consultationId || !billingOrder || billingOrder.consultationId !== consultationId) {
      router.dismissTo(ROUTES.PATIENT.HISTORY);
      return;
    }
    const target = { consultationId };
    if (billingOrder.orderType === "FOLLOW_UP") {
      router.dismissTo({
        pathname: ROUTES.PATIENT.CHECKOUT,
        params: { ...target, followUp: "true", followUpOrderId: billingOrder.id, holdExpiresAt: params.holdExpiresAt },
      });
      return;
    }
    if (billingOrder.orderType === "EXTENSION") {
      if (!billingOrder.durationMinutes || billingOrder.durationMinutes <= 0) {
        router.dismissTo({ pathname: ROUTES.PATIENT.OVERTIME_MODAL, params: target });
        return;
      }
      router.dismissTo({ pathname: ROUTES.PATIENT.CHECKOUT, params: { ...target, overtime: String(billingOrder.durationMinutes) } });
      return;
    }
    router.dismissTo({ pathname: ROUTES.PATIENT.CHECKOUT, params: target });
  };

  const handleProceedToChatRoom = () => {
    if (!consultationId || !canShowInvoice || billingOrder?.consultationId !== consultationId) return;
    if (paymentContextQuery.consultationStatus === "CANCELLED") {
      navigateClearingPaymentStack(router, navigationRoutes, ROUTES.PATIENT.HISTORY, ROUTES.PATIENT.DASHBOARD);
      return;
    }
    if (billingOrder.orderType === "FOLLOW_UP") {
      navigateClearingPaymentStack(
        router,
        navigationRoutes,
        { pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } },
        ROUTES.PATIENT.DASHBOARD,
      );
      return;
    }
    haptics.success();
    const finished = paymentContextQuery.consultationStatus === "FINISHED";
    navigateClearingPaymentStack(
      router,
      navigationRoutes,
      {
        pathname: finished ? ROUTES.PATIENT.SESSION_SUMMARY : ROUTES.PATIENT.CHAT_ROOM,
        params: {
          consultationId: consultationId || "",
          ...(finished ? { step: "result", fromPayment: "true" } : {}),
        },
      },
      ROUTES.PATIENT.DASHBOARD,
    );
  };

  const hostedVaUrl = getTrustedDuitkuCheckoutUrl(
    paymentResult?.paymentUrl,
    new URL(API_BASE_URL).hostname === "api.staging.seraphany.id",
  );
  const openHostedVa = async () => {
    if (!hostedVaUrl || pastDeadline()) return;
    try {
      await Linking.openURL(hostedVaUrl);
    } catch {
      setServerReason("Halaman pembayaran belum bisa dibuka. Coba lagi atau ganti metode pembayaran.");
    }
  };

  const vaNumberDisplay =
    paymentResult?.vaNumber ||
    (paymentResult || serverReason
        ? "Nomor virtual account belum tersedia"
        : "Memuat nomor Virtual Account...");
  const rawExpiryValue = billingOrder?.orderType === "FOLLOW_UP"
    ? earliestPaymentExpiry(params.holdExpiresAt, billingOrder.expiresAt, paymentResult?.expiryTime)
    : earliestPaymentExpiry(paymentResult?.expiryTime, billingOrder?.expiresAt);
  const parsedExpiry = rawExpiryValue ? new Date(rawExpiryValue) : null;
  const hasValidExpiry = Boolean(parsedExpiry && !Number.isNaN(parsedExpiry.getTime()));
  const deadlineDisplay =
    hasValidExpiry && parsedExpiry
      ? parsedExpiry.toLocaleString("id-ID", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Batas waktu belum tersedia";
  const deadlineMs = hasValidExpiry ? parsedExpiry?.getTime() : undefined;
  const pastDeadline = () => deadlineMs != null && Date.now() >= deadlineMs;
  const isInstructionReady = Boolean(paymentResult) && !pastDeadline();
  const handleCountdownExpire = () => {
    if (!isBillingOrderPaid) {
      setActiveMode("expired");
      void handleCheckStatus({ silent: true });
    }
  };
  const handlePaidAction = () => {
    setActiveMode("checking");
  };
  const handleOpenEwalletApp = async (walletLabel: string) => {
    haptics.medium();
    if (pastDeadline()) return handleCountdownExpire();
    const checkoutUrl = hostedVaUrl;
    if (!checkoutUrl) {
      haptics.error();
      Alert.alert(
        "Tautan Belum Siap",
        `Tautan pembayaran ${walletLabel} belum tersedia. Tunggu sebentar atau pilih “Periksa pembayaran” jika sudah membayar.`,
      );
      return;
    }
    try {
      await Linking.openURL(checkoutUrl);
      setActiveMode("checking");
    } catch {
      haptics.error();
      Alert.alert(
        `Gagal Membuka ${walletLabel}`,
        `Pastikan aplikasi ${walletLabel} terpasang di perangkat Anda atau pilih metode pembayaran lain.`,
      );
    }
  };

  const lockedOrderChannel =
    billingOrder?.paymentId && !isBillingOrderExpired
      ? extractBillingGatewayChannelCode(billingOrder.gatewayChannel)
      : undefined;

  const channelDisplay = resolvePaymentChannelDisplay(
    lockedOrderChannel ||
      channelCode ||
      paymentInvoiceQuery.data?.paymentMethod?.channel ||
      method ||
      paymentResult?.paymentType,
  );

  return {
    consultationId,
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
  };
}
