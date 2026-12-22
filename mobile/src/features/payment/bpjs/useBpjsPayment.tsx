import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getCapability } from "@/config/capabilities";
import { useCheckBpjsEligibility, usePatientProfile, useValidatedServerPaymentContext } from "@/hooks/useApiQueries";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";

export function useBpjsPayment() {
  const router = useRouter();
  const params = useLocalSearchParams<{ consultationId?: string }>();
  // Route value only. No invented consultation id.
  const consultationId = Array.isArray(params.consultationId)
    ? params.consultationId[0]
    : params.consultationId;
  const paymentContextQuery = useValidatedServerPaymentContext(consultationId);
  const serverContext = paymentContextQuery?.context;
  const isContextLoading = paymentContextQuery?.isLoading ?? false;
  const isContextFetching = paymentContextQuery?.isFetching ?? false;
  const isContextSuccess =
    paymentContextQuery?.isSuccess ?? Boolean(serverContext);
  const isContextError = paymentContextQuery?.isError ?? false;
  const refetchContext = paymentContextQuery?.refetch;
  const {
    data: patientProfile,
    isLoading: isProfileLoading,
    isFetching: isProfileFetching,
    isSuccess: isProfileSuccess,
    isError: isProfileError,
    refetch: refetchProfile,
  } = usePatientProfile();
  const serverBillingOrderId = serverContext?.billingOrderId;
  const isProfileReady = isProfileSuccess ?? Boolean(patientProfile);
  const [enteredNumber, setMemberNumber] = useState<string>();
  const memberNumber = (enteredNumber ?? patientProfile?.bpjsNumber ?? "").trim();
  const eligibilityMutation = useCheckBpjsEligibility();

  const bpjsCapability = getCapability("bpjsEligibility");
  const canRequestEligibility =
    bpjsCapability === "live" &&
    Boolean(serverBillingOrderId && paymentContextQuery.billingOrder?.payerType === "BPJS" && /^\d{13}$/.test(memberNumber)) &&
    isContextSuccess &&
    isProfileReady &&
    !isContextFetching &&
    !isProfileFetching &&
    !isContextError &&
    !isProfileError;
  const isSubmitting = eligibilityMutation.isPending;
  const canConfirmBpjs =
    Boolean(consultationId) && canRequestEligibility &&
    !isSubmitting &&
    eligibilityMutation.data?.eligibility === "ELIGIBLE" &&
    eligibilityMutation.variables?.context.billingOrderId === serverBillingOrderId &&
    eligibilityMutation.variables?.memberNumber === memberNumber;
  const prerequisitesLoading =
    isContextLoading ||
    isContextFetching ||
    isProfileLoading ||
    isProfileFetching;
  const prerequisitesError = isContextError || isProfileError;
  const requestUnavailable =
    bpjsCapability === "unavailable" ||
    (!prerequisitesLoading && !prerequisitesError && (!serverBillingOrderId || paymentContextQuery.billingOrder?.payerType !== "BPJS"));

  const handleRetry = () => {
    if (
      !canRequestEligibility ||
      !serverContext ||
      !serverBillingOrderId ||
      !memberNumber
    ) {
      haptics.error();
      return;
    }

    eligibilityMutation.mutate({
      context: serverContext,
      memberNumber,
    });
  };

  const handlePrerequisiteRetry = () => {
    if (isContextError) refetchContext?.();
    if (isProfileError) refetchProfile?.();
  };

  const handleConfirmBpjs = () => {
    if (!canConfirmBpjs || !consultationId) {
      haptics.error();
      return;
    }
    haptics.success();
    router.push({
      pathname: ROUTES.PATIENT.CHAT_ROOM,
      params: { consultationId },
    });
  };

  const eligibilityLabel = eligibilityMutation.isError
    ? "Validasi gagal"
    : canConfirmBpjs ? "Kelayakan BPJS terkonfirmasi"
    : eligibilityMutation.isSuccess && eligibilityMutation.variables?.memberNumber === memberNumber
      ? "Manfaat BPJS belum dapat dipastikan."
      : eligibilityMutation.isPending
        ? "Memvalidasi..."
        : isProfileLoading ||
            isProfileFetching ||
            isContextLoading ||
            isContextFetching
            ? "Memuat data BPJS..."
            : "Belum diperiksa";

  return {
    router,
    patientProfile,
    memberNumber,
    setMemberNumber,
    eligibilityMutation,
    bpjsCapability,
    canRequestEligibility,
    isSubmitting,
    canConfirmBpjs,
    prerequisitesLoading,
    prerequisitesError,
    requestUnavailable,
    handleRetry,
    handlePrerequisiteRetry,
    handleConfirmBpjs,
    eligibilityLabel,
  };
}
