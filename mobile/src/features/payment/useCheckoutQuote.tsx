import { followUpDeadline } from "./paymentParams";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  paymentService,
  extractBillingGatewayChannelCode,
  toBillingGatewayChannelKey,
} from "@/api/payment.service";
import {
  usePractitioner,
  useValidatedServerPaymentContext,
  usePaymentMethods,
} from "@/hooks/useApiQueries";
import { getCapability } from "@/config/capabilities";
import { catalogSelection } from "./catalogSelection";

export function useCheckoutQuote() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    consultationId?: string;
    followUp?: string;
    followUpOrderId?: string;
    holdExpiresAt?: string;
    overtime?: string;
  }>();

  const consultationId = Array.isArray(params.consultationId)
    ? params.consultationId[0]
    : params.consultationId;
  const overtimeMinutes = Array.isArray(params.overtime)
    ? Number(params.overtime[0])
    : Number(params.overtime);
  const paymentContextQuery = useValidatedServerPaymentContext(consultationId);
  const rawBillingOrder = paymentContextQuery.billingOrder;
  // Core requires 60 minutes for a new initial order. Follow-up uses its issued order.
  const durationMinutes = params.overtime != null ? overtimeMinutes
    : rawBillingOrder?.orderType === "FOLLOW_UP" ? rawBillingOrder.durationMinutes : 60;
  const orderType: "INITIAL" | "EXTENSION" =
    Number.isFinite(overtimeMinutes) && overtimeMinutes > 0
      ? "EXTENSION"
      : "INITIAL";

  const { data: remoteDoctor } = usePractitioner(paymentContextQuery.practitionerId);
  const isFollowUp = params.followUp === "true" || params.holdExpiresAt != null || Boolean(params.followUpOrderId) ||
    (orderType === "INITIAL" && rawBillingOrder?.orderType === "FOLLOW_UP");
  const matchesCurrentOrderType = isFollowUp
    ? rawBillingOrder?.orderType === "FOLLOW_UP" &&
      (!params.followUpOrderId || rawBillingOrder.id === params.followUpOrderId)
    :
    !rawBillingOrder ||
    rawBillingOrder.orderType === orderType;
  const billingOrder = matchesCurrentOrderType ? rawBillingOrder : null;
  const followUpOrderChanged = Boolean(isFollowUp && (
    paymentContextQuery.consultationStatus === "CANCELLED" ||
    (rawBillingOrder && !matchesCurrentOrderType)
  ));
  const holdDeadline = followUpDeadline(params.holdExpiresAt, billingOrder?.expiresAt);
  const serverContext = matchesCurrentOrderType
    ? paymentContextQuery?.context
    : undefined;
  const isContextLoading = paymentContextQuery?.isLoading ?? false;
  const isContextFetching = paymentContextQuery?.isFetching ?? false;
  const isContextError = paymentContextQuery?.isError ?? false;
  const refetchContext = paymentContextQuery?.refetch;

  const [appliedPromo, setAppliedPromo] = useState<string | undefined>(undefined);
  const [promoDiscount, setPromoDiscount] = useState<number>(0);
  const [selectedMethod, setSelectedMethod] = useState("");
  const [isCreatingOrder, setIsCreatingOrder] = useState<boolean>(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const isLockedOrderExpired = Boolean(
      billingOrder &&
      (billingOrder.paymentStatus === "EXPIRED" ||
        billingOrder.paymentStatus === "FAILED" ||
        billingOrder.paymentStatus === "CANCELLED"),
  );
  const isOrderPastDeadline = Boolean(
      billingOrder &&
      billingOrder.paymentStatus === "PENDING" &&
      billingOrder.expiresAt &&
      Number.isFinite(Date.parse(billingOrder.expiresAt)) &&
      Date.parse(billingOrder.expiresAt) < Date.now(),
  );
  const lockedActiveChannel =
    (isFollowUp || billingOrder?.paymentId) &&
    billingOrder?.paymentStatus === "PENDING"
      ? extractBillingGatewayChannelCode(billingOrder.gatewayChannel)
      : undefined;

  const quoteRequired = !isFollowUp && !lockedActiveChannel && billingOrder?.paymentStatus !== "PAID";
  const validDuration = durationMinutes != null && Number.isInteger(durationMinutes) &&
    durationMinutes > 0 && (params.overtime == null || [15, 30].includes(durationMinutes));
  const quoteEnabled = quoteRequired && validDuration && Boolean(consultationId) && paymentContextQuery.isSuccess;
  const baseQuote = useQuery({
    queryKey: ["billingPreview", consultationId, orderType, durationMinutes],
    enabled: quoteEnabled && (!billingOrder || isLockedOrderExpired),
    queryFn: ({ signal }) => paymentService.previewBillingOrder(consultationId!, {
      orderType, durationMinutes, payerType: "SELF_PAY",
    }, signal),
    retry: false,
  });
  const basePrice = (!isLockedOrderExpired && billingOrder ? billingOrder.grossAmount : baseQuote.data?.baseAmount);
  const paymentMethodsQuery = usePaymentMethods(basePrice, "IDR");
  const { groups: resolvedMethodGroups, method: resolvedMethodItem } = catalogSelection(
    paymentMethodsQuery.isError ? undefined : paymentMethodsQuery.data,
    basePrice, selectedMethod, lockedActiveChannel,
  );

  const doctorName = remoteDoctor?.fullName?.trim() || "";
  const doctorRole = remoteDoctor?.title || "Praktisi";
  const doctorAvatar = remoteDoctor?.avatar || "";

  const contextReady =
    ((paymentContextQuery?.isSuccess ?? Boolean(serverContext)) &&
      !(paymentContextQuery?.isFetching ?? false) &&
      !(paymentContextQuery?.isError ?? false));
  const paymentCapability = getCapability("payment");
  const paymentEnabled =
    (paymentCapability === "live" &&
      contextReady && validDuration &&
      Boolean(serverContext || consultationId));
  const paymentUnavailable =
    (paymentCapability === "unavailable" ||
      (!isContextLoading &&
        !isContextFetching &&
        !isContextError &&
        !consultationId &&
        !serverContext));

  const resolvedGatewayChannel =
    lockedActiveChannel ||
    toBillingGatewayChannelKey(
      resolvedMethodItem?.key || resolvedMethodItem?.channelCode || "",
      resolvedMethodItem?.methodType,
    );


  const channelQuote = useQuery({
    queryKey: ["billingPreview", consultationId, orderType, durationMinutes, resolvedGatewayChannel, appliedPromo],
    enabled: quoteEnabled && Boolean(resolvedMethodItem?.available && resolvedGatewayChannel),
    queryFn: ({ signal }) => paymentService.previewBillingOrder(consultationId!, {
      orderType, durationMinutes, payerType: "SELF_PAY", gatewayChannel: resolvedGatewayChannel,
      discountCode: appliedPromo,
    }, signal),
    retry: false,
  });
  const quote = quoteRequired ? channelQuote.data : undefined;
  const effectiveDiscount = quote?.discountAmount ?? billingOrder?.discountAmount ?? promoDiscount;
  const totalAmount = quoteRequired ? quote?.estimatedTotalPayable : billingOrder?.totalAmount;
  const netAmount = quote?.netAmount ?? (billingOrder ? billingOrder.grossAmount - billingOrder.discountAmount : undefined);
  const adminFee = totalAmount != null && netAmount != null ? totalAmount - netAmount : undefined;
  const priceReady = basePrice != null && totalAmount != null && (!quoteRequired ||
    (quote && !channelQuote.isFetching && !channelQuote.isError && (!appliedPromo || quote.discountEligible)));
  const priceFailed = baseQuote.isError || channelQuote.isError ||
    Boolean(quote && totalAmount == null);

  return {
    router,
    consultationId,
    paymentContextQuery,
    durationMinutes,
    orderType,
    remoteDoctor,
    isFollowUp,
    followUpOrderChanged,
    billingOrder,
    holdDeadline,
    serverContext,
    isContextLoading,
    isContextFetching,
    isContextError,
    refetchContext,
    appliedPromo,
    setAppliedPromo,
    promoDiscount,
    setPromoDiscount,
    selectedMethod,
    setSelectedMethod,
    isCreatingOrder,
    setIsCreatingOrder,
    orderError,
    setOrderError,
    isLockedOrderExpired,
    isOrderPastDeadline,
    lockedActiveChannel,
    validDuration,
    baseQuote,
    basePrice,
    paymentMethodsQuery,
    resolvedMethodGroups,
    doctorName,
    doctorRole,
    doctorAvatar,
    paymentEnabled,
    paymentUnavailable,
    resolvedMethodItem,
    resolvedGatewayChannel,
    channelQuote,
    quote,
    effectiveDiscount,
    adminFee,
    totalAmount,
    priceReady,
    priceFailed,
  };
}
