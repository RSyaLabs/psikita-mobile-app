import { followUpService } from "@/api/followup.service";
import { canPayFollowUp } from "@/features/follow-up/scheduling";
import { resolveExtensionProduct } from "@/api/payment/extensions";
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
  const followUpRoute = params.followUp === "true" || params.holdExpiresAt != null || Boolean(params.followUpOrderId);
  const requestedType = followUpRoute ? "FOLLOW_UP" : params.overtime != null ? "EXTENSION" : undefined;
  const paymentContextQuery = useValidatedServerPaymentContext(consultationId, requestedType);
  const rawBillingOrder = paymentContextQuery.billingOrder;
  const isFollowUp = followUpRoute || (!requestedType && rawBillingOrder?.orderType === "FOLLOW_UP");
  const orderType: "INITIAL" | "FOLLOW_UP" | "EXTENSION" = isFollowUp ? "FOLLOW_UP" : requestedType ?? "INITIAL";
  const needsSlot = isFollowUp && !rawBillingOrder && !params.followUpOrderId &&
    !!consultationId && paymentContextQuery.isSuccess;
  const slot = useQuery({
    queryKey: ["checkout-slot", consultationId],
    enabled: needsSlot,
    queryFn: ({ signal }) => followUpService.getBookedSlot(consultationId!, signal),
    retry: false,
    refetchOnMount: "always",
  });
  const booked = needsSlot && slot.isSuccess && canPayFollowUp(slot.data ?? undefined) ? slot.data : undefined;
  const durationMinutes = orderType === "EXTENSION" ? overtimeMinutes
    : orderType === "FOLLOW_UP" ? rawBillingOrder?.durationMinutes ?? booked?.durationMinutes ?? 0 : 60;
  const { data: remoteDoctor } = usePractitioner(paymentContextQuery.practitionerId);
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
  const holdDeadline = followUpDeadline(params.holdExpiresAt ?? booked?.holdExpiresAt ?? undefined, booked?.holdExpiresAt ?? billingOrder?.expiresAt);
  const serverContext = matchesCurrentOrderType
    ? paymentContextQuery?.context
    : undefined;
  const isContextLoading = paymentContextQuery?.isLoading ?? false;
  const isContextFetching = paymentContextQuery.isFetching || (needsSlot && slot.isFetching);
  const isContextError = paymentContextQuery?.isError ?? false;
  const refetchContext = () => { if (needsSlot) void slot.refetch(); return paymentContextQuery.refetch(); };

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

  const otherPayer = Boolean(billingOrder && billingOrder.payerType !== "SELF_PAY");
  const quoteRequired = (!isFollowUp || !!booked) && !lockedActiveChannel && billingOrder?.paymentStatus !== "PAID";
  const validDuration = durationMinutes != null && Number.isInteger(durationMinutes) &&
    durationMinutes > 0 && !(isFollowUp && params.overtime != null) && (params.overtime == null || [15, 30].includes(durationMinutes));
  const requestId = paymentContextQuery.matchingRequestId;
  const needsProduct = orderType === "EXTENSION" && !!requestId && !lockedActiveChannel && validDuration;
  const product = useQuery({
    queryKey: ["extension-product", consultationId, requestId, durationMinutes],
    enabled: needsProduct && !!consultationId,
    queryFn: ({ signal }) => resolveExtensionProduct(requestId!, consultationId!, durationMinutes, signal),
    retry: false,
  });
  const extensionProductId = needsProduct ? product.data ?? undefined : undefined;
  const productReady = !needsProduct || (product.isSuccess && !product.isFetching);
  const quoteEnabled = productReady && !otherPayer && !isContextFetching && quoteRequired && validDuration && Boolean(consultationId) && paymentContextQuery.isSuccess;
  const baseQuote = useQuery({
    queryKey: ["billingPreview", consultationId, orderType, durationMinutes, extensionProductId],
    enabled: quoteEnabled && (!billingOrder || isLockedOrderExpired),
    queryFn: ({ signal }) => paymentService.previewBillingOrder(consultationId!, {
      orderType, durationMinutes, extensionProductId, payerType: "SELF_PAY",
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
      productReady && !otherPayer && contextReady && validDuration &&
      Boolean(serverContext || consultationId));
  const paymentUnavailable =
    (otherPayer || paymentCapability === "unavailable" ||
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
    queryKey: ["billingPreview", consultationId, orderType, durationMinutes, extensionProductId, resolvedGatewayChannel, appliedPromo],
    enabled: quoteEnabled && Boolean(resolvedMethodItem?.available && resolvedGatewayChannel),
    queryFn: ({ signal }) => paymentService.previewBillingOrder(consultationId!, {
      orderType, durationMinutes, extensionProductId, payerType: "SELF_PAY", gatewayChannel: resolvedGatewayChannel,
      discountCode: appliedPromo,
    }, signal),
    retry: false,
  });
  const quote = quoteRequired ? channelQuote.data : undefined;
  const effectiveDiscount = quote?.discountAmount ?? billingOrder?.discountAmount ?? promoDiscount;
  const totalAmount = quoteRequired ? quote?.estimatedTotalPayable : billingOrder?.totalAmount;
  const netAmount = quote?.netAmount ?? (billingOrder ? billingOrder.grossAmount - billingOrder.discountAmount : undefined);
  const adminFee = totalAmount != null && netAmount != null ? totalAmount - netAmount : undefined;
  const sourceChanged = !!quote && !!baseQuote.data && (
    quote.priceSourceId !== baseQuote.data.priceSourceId ||
    quote.priceSourceVersion !== baseQuote.data.priceSourceVersion ||
    quote.baseAmount !== baseQuote.data.baseAmount
  );
  const priceReady = !sourceChanged && basePrice != null && totalAmount != null && (!quoteRequired ||
    (quote && !channelQuote.isFetching && !channelQuote.isError && (!appliedPromo || quote.discountEligible)));
  const priceFailed = sourceChanged || baseQuote.isError || channelQuote.isError ||
    Boolean(quote && totalAmount == null);

  return {
    router,
    consultationId,
    paymentContextQuery,
    durationMinutes,
    orderType,
    booked,
    extensionProductId,
    product,
    needsProduct,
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
