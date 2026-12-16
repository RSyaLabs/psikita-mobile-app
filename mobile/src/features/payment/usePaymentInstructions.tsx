import { earliestPaymentExpiry } from "./paymentParams";
import type { PaymentParams } from "./paymentParams";
import { Alert, Linking } from "react-native";
import { haptics } from "@/utils/haptics";
import {
  navigateClearingPaymentStack,
  safeNavigateBack,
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
    safeNavigateBack(router, ROUTES.PATIENT.CHECKOUT);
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
    if (!hostedVaUrl) return;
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
    : paymentResult?.expiryTime || billingOrder?.expiresAt || undefined;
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
  const isInstructionReady = Boolean(paymentResult);
  const handleCountdownExpire = () => {
    if (!isBillingOrderPaid) {
      if (billingOrder?.orderType === "FOLLOW_UP") setActiveMode("expired");
      void handleCheckStatus({ silent: true });
    }
  };
  const handlePaidAction = () => {
    setActiveMode("checking");
  };
  const handleOpenEwalletApp = async (walletLabel: string) => {
    haptics.medium();
    const checkoutUrl = hostedVaUrl;
    if (!checkoutUrl) {
      haptics.error();
      Alert.alert(
        "Tautan Belum Siap",
        `Tautan pembayaran ${walletLabel} belum tersedia. Tunggu sebentar atau tekan Saya Sudah Bayar setelah membayar.`,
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
        `Pastikan aplikasi ${walletLabel} terpasang di perangkatmu atau pilih metode pembayaran lain.`,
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
