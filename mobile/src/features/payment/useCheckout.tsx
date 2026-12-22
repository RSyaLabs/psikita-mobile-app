import { canPayFollowUp } from "@/features/follow-up/scheduling";
import { followUpService } from "@/api/followup.service";
import { instructionMode } from "@/features/payment/instructions";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useIsFocused } from "@react-navigation/native";
import React from "react";
import { Alert } from "react-native";
import { haptics } from "@/utils/haptics";
import {
  paymentService,
  createBillingOrderIdempotencyKey,
  extractBillingGatewayChannelCode,
} from "@/api/payment.service";
import { ROUTES } from "@/constants";
import { navigateClearingPaymentStack, useOptionalNavigationRoutes } from "@/utils/navigation";
import { useCheckoutQuote } from "./useCheckoutQuote";

export function useCheckout() {
  const focused = useIsFocused();
  const {
    router, consultationId, paymentContextQuery, durationMinutes, orderType, booked, extensionProductId, product, needsProduct,
    isFollowUp, followUpOrderChanged, billingOrder, holdDeadline, serverContext, isContextLoading,
    isContextFetching, isContextError, refetchContext, appliedPromo, setAppliedPromo,
    promoDiscount, setPromoDiscount, selectedMethod, setSelectedMethod,
    isCreatingOrder, setIsCreatingOrder, orderError, setOrderError, isLockedOrderExpired,
    isOrderPastDeadline, lockedActiveChannel, validDuration, baseQuote, basePrice,
    paymentMethodsQuery, resolvedMethodGroups, doctorName, doctorRole,
    doctorAvatar, paymentEnabled, paymentUnavailable, resolvedMethodItem,
    resolvedGatewayChannel, channelQuote, quote, effectiveDiscount, adminFee, totalAmount,
    priceReady, priceFailed,
  } = useCheckoutQuote();
  const handleApplyPromo = async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!paymentEnabled || !cleanCode || !validDuration || !durationMinutes) return;


    if (!consultationId) {
      haptics.error();
      Alert.alert("Konsultasi Belum Siap", "Kode promo hanya dapat dicek untuk sesi aktif.");
      return;
    }

    try {
      if (isFollowUp) return;
      const preview = await paymentService.previewBillingOrder(consultationId, {
        orderType,
        durationMinutes,
        extensionProductId,
        payerType: "SELF_PAY",
        discountCode: cleanCode,
        gatewayChannel: resolvedGatewayChannel || undefined,
      });
      if (preview.discountEligible === false || !Number.isFinite(preview.discountAmount) || Number(preview.discountAmount) <= 0) {
        haptics.error();
        Alert.alert(
          "Promo Tidak Berlaku",
          "Kode promo tidak memenuhi syarat pesanan ini.",
        );
        return;
      }
      setAppliedPromo(cleanCode);
      setPromoDiscount(Number(preview.discountAmount));
      haptics.success();
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Memeriksa Promo",
        actionErrorMessage(err, "Kode promo tidak valid atau gagal diverifikasi."),
      );
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(undefined);
    setPromoDiscount(0);
    haptics.selection();
  };

  const isOrderPaid = billingOrder?.paymentStatus === "PAID";
  const isOrderExpired = isLockedOrderExpired;
  const navigationRoutes = useOptionalNavigationRoutes();

  const consultationStatus = paymentContextQuery.consultationStatus;
  const openPaidConsultation = React.useCallback((id: string) => {
    if (consultationStatus === "CANCELLED") {
      navigateClearingPaymentStack(router, navigationRoutes, ROUTES.PATIENT.HISTORY, ROUTES.PATIENT.DASHBOARD);
      return;
    }
    if (isFollowUp) {
      navigateClearingPaymentStack(
        router,
        navigationRoutes,
        { pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } },
        ROUTES.PATIENT.DASHBOARD,
      );
      return;
    }
    const finished = consultationStatus === "FINISHED";
    navigateClearingPaymentStack(
      router,
      navigationRoutes,
      {
        pathname: finished ? ROUTES.PATIENT.SESSION_SUMMARY : ROUTES.PATIENT.CHAT_ROOM,
        params: { consultationId: id, ...(finished ? { step: "result", fromPayment: "true" } : {}) },
      },
      ROUTES.PATIENT.DASHBOARD,
    );
  }, [consultationStatus, router, navigationRoutes, isFollowUp]);

  React.useEffect(() => {
    if (!focused || !consultationId || isContextFetching || isContextError) return;
    if (!isOrderPaid && billingOrder?.payerType === "BPJS") {
      router.replace({ pathname: ROUTES.PATIENT.PAYMENT_BPJS, params: { consultationId } });
      return;
    }
    if (!isOrderPaid) return;
    if (!isFollowUp && !consultationStatus) return;
    openPaidConsultation(consultationId);
  }, [focused, billingOrder?.payerType, router, consultationId, consultationStatus, isFollowUp, isOrderPaid, openPaidConsultation, isContextFetching, isContextError]);

  const paying = React.useRef(false);
  const handlePay = async () => {
    if (paying.current) return;
    paying.current = true;
    try {
      await proceed();
    } finally {
      paying.current = false;
    }
  };

  const proceed = async () => {
    if (!paymentEnabled || !durationMinutes || !priceReady || (!lockedActiveChannel && !resolvedMethodItem?.available)) return;
    if (quote && Date.parse(quote.estimateExpiresAt) <= Date.now()) {
      await channelQuote.refetch();
      setOrderError("Periksa kembali jumlah pembayaran sebelum melanjutkan.");
      return;
    }
    setOrderError(null);

    let targetConsultationId = serverContext?.consultationId || consultationId;
    if (!targetConsultationId) {
      haptics.error();
      setOrderError("Pilih sesi konsultasi terlebih dahulu sebelum membayar.");
      return;
    }

    if (isOrderPaid) {
      haptics.success();
      openPaidConsultation(targetConsultationId);
      return;
    }

    const existingGatewayChannel = extractBillingGatewayChannelCode(
      billingOrder?.gatewayChannel,
    );
    const promoDiscountChanged =
      Boolean(billingOrder) &&
      !billingOrder?.paymentId &&
      promoDiscount > 0 &&
      billingOrder?.discountAmount !== promoDiscount;
    let refreshedOrderForPay = billingOrder;
    let paymentDeadline = holdDeadline;
    if (isFollowUp && !booked) {
      if (followUpOrderChanged || !billingOrder || !Number.isFinite(holdDeadline) || Date.now() >= holdDeadline) return;
      setIsCreatingOrder(true);
      try {
        const current = await paymentContextQuery.refetch();
        const latest = current.data;
        if (current.isError || !latest || latest.id !== billingOrder.id ||
            latest.consultationId !== consultationId || latest.orderType !== "FOLLOW_UP") {
          setOrderError("Tagihan sudah berubah. Buka jadwal terbaru untuk melanjutkan.");
          return;
        }
        if (latest.paymentStatus === "PAID") {
          openPaidConsultation(targetConsultationId);
          return;
        }
        const latestDeadline = Date.parse(latest.expiresAt ?? "");
        if (latest.expiresAt && !Number.isFinite(latestDeadline)) {
          setOrderError("Batas pembayaran belum bisa diperiksa. Muat ulang tagihan.");
          return;
        }
        if (Number.isFinite(latestDeadline)) paymentDeadline = Math.min(holdDeadline, latestDeadline);
        if (Date.now() >= paymentDeadline) {
          setOrderError("Waktu pembayaran habis. Periksa jadwal terbaru.");
          return;
        }
        refreshedOrderForPay = latest;
      } finally {
        setIsCreatingOrder(false);
      }
    }
    if (!isFollowUp && isOrderPastDeadline && billingOrder?.paymentId && serverContext) {
      setIsCreatingOrder(true);
      try {
        // A missing gateway response can still be recovered from the authoritative order.
        await Promise.allSettled([
          paymentService.syncPaymentStatus(billingOrder.paymentId, serverContext.billingOrderId),
        ]);
        const current = await paymentContextQuery.refetch();
        if (current.isError || current.data?.id !== billingOrder.id) {
          setOrderError("Tagihan berubah. Periksa kembali sebelum melanjutkan.");
          return;
        }
        refreshedOrderForPay = current.data;
        if (current.data.paymentStatus === "PENDING") {
          setOrderError("Pembayaran belum terkonfirmasi. Coba periksa kembali nanti.");
          return;
        }
        if (refreshedOrderForPay?.paymentStatus === "PAID") {
          haptics.success();
          await refetchContext?.();
          openPaidConsultation(targetConsultationId);
          return;
        }
      } finally {
        setIsCreatingOrder(false);
      }
    }

    const syncedOrderExpired = Boolean(
      refreshedOrderForPay &&
        (refreshedOrderForPay.paymentStatus === "EXPIRED" ||
          refreshedOrderForPay.paymentStatus === "FAILED" ||
          refreshedOrderForPay.paymentStatus === "CANCELLED"),
    );
    const needsFreshOrder =
      !serverContext ||
      isOrderExpired ||
      syncedOrderExpired ||
      promoDiscountChanged ||
      (!refreshedOrderForPay?.paymentId &&
        existingGatewayChannel &&
        existingGatewayChannel !== resolvedGatewayChannel);

    if (isFollowUp && (followUpOrderChanged || (needsFreshOrder && !booked) || !Number.isFinite(holdDeadline) || Date.now() >= holdDeadline)) {
      setOrderError("Tagihan tindak lanjut belum tersedia atau sudah kedaluwarsa. Periksa kembali jadwal Anda.");
      return;
    }
    if (needsFreshOrder) {
      setIsCreatingOrder(true);
      try {
        if (booked) {
          const latest = await followUpService.getBookedSlot(targetConsultationId);
          if (!latest || latest.id !== booked.id || !canPayFollowUp(latest) ||
              latest.durationMinutes !== durationMinutes || latest.holdExpiresAt !== booked.holdExpiresAt ||
              latest.scheduledAt !== booked.scheduledAt || Date.now() >= paymentDeadline) {
            setOrderError("Slot sudah berubah. Periksa jadwal terbaru sebelum membayar.");
            return;
          }
        }
        if (orderType === "INITIAL" && !billingOrder && !paymentContextQuery.matchingRequestId &&
            await followUpService.hasScheduledConsultation(targetConsultationId)) {
          navigateClearingPaymentStack(router, navigationRoutes,
            { pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } },
            ROUTES.PATIENT.DASHBOARD);
          return;
        }

        const baseKey = createBillingOrderIdempotencyKey(targetConsultationId, {
          orderType,
          durationMinutes,
          payerType: "SELF_PAY",
          extensionProductId,
          discountCode: appliedPromo,
          gatewayChannel: resolvedGatewayChannel,
        });
        const idempotencyKey =
          (isOrderExpired || syncedOrderExpired) && refreshedOrderForPay?.id
            ? `${baseKey}:replace:${refreshedOrderForPay.id}`
            : baseKey;
        const created = await paymentService.createBillingOrder(targetConsultationId, {
          orderType,
          durationMinutes,
          payerType: "SELF_PAY",
          extensionProductId,
          discountCode: appliedPromo,
          gatewayChannel: resolvedGatewayChannel,
          idempotencyKey,
        });
        targetConsultationId = created.consultationId;
        refreshedOrderForPay = created;
        const current = await paymentContextQuery.refetch();
        if (current.isError || current.data?.id !== created.id ||
            current.data.durationMinutes !== durationMinutes) {
          setOrderError("Tagihan baru belum dapat dipastikan. Muat ulang sebelum membayar.");
          return;
        }
        refreshedOrderForPay = current.data;
      } catch (err: unknown) {
        haptics.error();
        setOrderError(
          actionErrorMessage(err, "Tagihan belum bisa dibuat. Silakan coba lagi."),
        );
        return;
      } finally {
        setIsCreatingOrder(false);
      }
    }

    if (!refreshedOrderForPay?.id) {
      setOrderError("Tagihan belum tersedia. Silakan muat ulang.");
      return;
    }
    if (refreshedOrderForPay.consultationId !== consultationId ||
        refreshedOrderForPay.orderType !== (isFollowUp ? "FOLLOW_UP" : orderType) ||
        refreshedOrderForPay.payerType !== "SELF_PAY" ||
        refreshedOrderForPay.paymentStatus !== "PENDING" ||
        refreshedOrderForPay.totalAmount !== totalAmount ||
        refreshedOrderForPay.durationMinutes !== durationMinutes) {
      setOrderError("Rincian tagihan berubah. Periksa kembali nominal dan durasi sebelum membayar.");
      return;
    }
    haptics.medium();

    const activeGatewayChannel = extractBillingGatewayChannelCode(
      refreshedOrderForPay.gatewayChannel,
    );
    if (activeGatewayChannel && activeGatewayChannel !== resolvedGatewayChannel) {
      setOrderError("Metode pembayaran berubah. Periksa kembali tagihan Anda.");
      return;
    }
    const effectiveGatewayChannel = activeGatewayChannel || resolvedGatewayChannel;
    const targetMode = instructionMode(effectiveGatewayChannel, resolvedMethodItem?.methodType);
    if (!targetMode) {
      setOrderError("Metode pembayaran tidak tersedia. Pilih metode lain.");
      return;
    }

    router.push({
      pathname: ROUTES.PATIENT.PAYMENT_REGULAR,
      params: {
        consultationId: targetConsultationId,
        billingOrderId: refreshedOrderForPay.id,
        ...(orderType !== "INITIAL" ? { orderType } : {}),
        ...(isFollowUp ? { holdExpiresAt: new Date(paymentDeadline).toISOString() } : {}),
        method: resolvedMethodItem?.key || effectiveGatewayChannel,
        mode: targetMode,
        channelCode: effectiveGatewayChannel,
      },
    });
  };

  return {
    router, isFollowUp, hasBookedSlot: !!booked, product, needsProduct, serverContext, followUpOrderChanged, holdDeadline, followUpOrderStatus: isFollowUp ? billingOrder?.paymentStatus : undefined, isContextLoading, isContextFetching, isContextError,
    refetchContext, appliedPromo, selectedMethod, setSelectedMethod,
    isCreatingOrder, orderError, lockedActiveChannel, baseQuote, basePrice,
    paymentMethodsQuery, resolvedMethodGroups, doctorName, doctorRole,
    doctorAvatar, paymentEnabled, paymentUnavailable, resolvedMethodItem, channelQuote,
    quote, effectiveDiscount, adminFee, totalAmount, priceReady, priceFailed,
    handleApplyPromo, handleRemovePromo, handlePay,
  };
}
