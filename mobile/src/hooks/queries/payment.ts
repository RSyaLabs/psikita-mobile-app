import { useCallback, useRef } from "react";
import {
  useQuery,
  useMutation,
  type MutateOptions,
} from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import {
  isServerPaymentContext,
} from "@/api/payment.service";
import { assertCapabilityLive } from "@/config/capabilities";
import {
  paymentService,
} from "@/api";
import { CreatePaymentInput, BpjsEligibilityDto, BpjsEligibilityInput, PaymentMethodsDto, PaymentResponseDto } from "@/types/api";

import {
  useConsultation,
} from "./consultation";

/**
 * Mengambil katalog metode pembayaran Duitku dengan estimasi biaya resmi server.
 */
export function usePaymentMethods(amount?: number, currency = "IDR") {
  return useQuery<PaymentMethodsDto>({
    queryKey: ["paymentMethods", amount, currency],
    queryFn: () => {
      if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        throw new Error("Jumlah tagihan belum tersedia.");
      }
      return paymentService.getPaymentMethods(amount, currency);
    },
    enabled: typeof amount === "number" && Number.isFinite(amount) && amount > 0,
    staleTime: 60 * 1000,
  });
}

export function usePaymentInvoice(paymentId?: string) {
  const normalizedId = paymentId?.trim() || "";
  return useQuery({
    queryKey: ["paymentInvoice", normalizedId],
    queryFn: ({ signal }) => paymentService.getPaymentInvoice(normalizedId, signal),
    enabled: Boolean(normalizedId),
    retry: false,
  });
}

/**
 * Fetch the active billing order for a consultation (`GET /consultations/{id}/billing-orders/current`)
 * and extract its API-adapter-minted ServerPaymentContext. If no billing order exists yet (404),
 * returns undefined context so checkout can mint one explicitly via createBillingOrder.
 */
export function useValidatedServerPaymentContext(consultationId?: string, orderType?: "FOLLOW_UP" | "EXTENSION") {
  const normalizedId = typeof consultationId === "string" ? consultationId.trim() : "";
  const isRealConsultationId = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(normalizedId);

  const consultationQuery = useConsultation(isRealConsultationId ? normalizedId : "");
  const billingQuery = useQuery({
    queryKey: ["billingOrder", "current", normalizedId, ...(orderType ? [orderType] : [])],
    enabled: isRealConsultationId,
    // Preserve the identity of the server-issued payment context across refetches.
    structuralSharing: false,
    refetchOnMount: "always",
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await paymentService.getCurrentBillingOrder(normalizedId, {
          signal,
          forceRefresh: true,
          orderType,
        });
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 404) {
          return null;
        }
        throw err;
      }
    },
  });

  const effectiveBillingOrder = billingQuery.isSuccess &&
    billingQuery.data?.consultationId === normalizedId ? billingQuery.data : null;
  const context = paymentService.serverPaymentContextFromApiResponse(effectiveBillingOrder);

  return {
    context,
    billingOrder: effectiveBillingOrder ?? null,
    consultationStatus: consultationQuery.data?.status,
    matchingRequestId: consultationQuery.data?.id === normalizedId
      ? consultationQuery.data.warRoomMatchingRequestId : undefined,
    practitionerId: consultationQuery.data?.id === normalizedId
      ? consultationQuery.data.practitionerId : undefined,
    resultStatus: consultationQuery.data?.resultStatus,
    isLoading: billingQuery.isLoading || consultationQuery.isLoading,
    isFetching: billingQuery.isFetching || consultationQuery.isFetching,
    isSuccess: billingQuery.isSuccess,
    status: billingQuery.status,
    isError: billingQuery.isError,
    error: billingQuery.error,
    refetch: billingQuery.refetch,
  };
}

/**
 * One-shot BPJS eligibility request. A 201 is represented by the explicit
 * accepted/unknown sentinel; retries and duplicate attempts are disabled.
 */
export function useCheckBpjsEligibility() {
  const mutation = useMutation({
    mutationFn: ({ context, memberNumber }: BpjsEligibilityInput) => {
      if (!isServerPaymentContext(context)) {
        throw new ApiError(
          "A validated server payment context is required",
          400,
          "PAYMENT_CONTEXT_UNAVAILABLE",
        );
      }

      assertCapabilityLive("bpjsEligibility");

      return paymentService.checkBpjsEligibility(context, memberNumber);
    },
  });
  const pendingRef = useRef(false);

  const mutate = useCallback(
    (
      input: BpjsEligibilityInput,
      options?: MutateOptions<BpjsEligibilityDto, Error, BpjsEligibilityInput>,
    ) => {
      if (pendingRef.current) return;

      pendingRef.current = true;
      mutation.mutate(input, {
        ...options,
        onSettled: (...args: any[]) => {
          pendingRef.current = false;
          (
            options?.onSettled as ((...settledArgs: any[]) => void) | undefined
          )?.(...args);
        },
      });
    },
    [mutation],
  );

  const mutateAsync = useCallback(
    async (input: BpjsEligibilityInput) => {
      if (pendingRef.current) {
        throw new Error("A BPJS eligibility submission is already pending");
      }

      pendingRef.current = true;
      try {
        return await mutation.mutateAsync(input);
      } finally {
        pendingRef.current = false;
      }
    },
    [mutation],
  );

  return { ...mutation, mutate, mutateAsync };
}

/**
 * Mutation hook to submit a payment. A ref guard closes the small window
 * before React Query re-renders `isPending`, so two taps cannot submit twice.
 */
export function useCreatePayment() {
  const mutation = useMutation({
    mutationFn: (input: CreatePaymentInput) => {
      if (!isServerPaymentContext(input?.context)) {
        throw new ApiError(
          "A validated server payment context is required",
          400,
          "PAYMENT_CONTEXT_UNAVAILABLE",
        );
      }

      assertCapabilityLive("payment");

      return paymentService.createPayment(input);
    },
  });
  const pendingRef = useRef(false);

  const mutate = useCallback(
    (
      input: CreatePaymentInput,
      options?: MutateOptions<PaymentResponseDto, Error, CreatePaymentInput>,
    ) => {
      if (pendingRef.current) return;

      pendingRef.current = true;
      mutation.mutate(input, {
        ...options,
        onSettled: (...args: any[]) => {
          pendingRef.current = false;
          (
            options?.onSettled as ((...settledArgs: any[]) => void) | undefined
          )?.(...args);
        },
      });
    },
    [mutation],
  );

  const mutateAsync = useCallback(
    async (input: CreatePaymentInput) => {
      if (pendingRef.current) {
        throw new Error("A payment submission is already pending");
      }

      pendingRef.current = true;
      try {
        return await mutation.mutateAsync(input);
      } finally {
        pendingRef.current = false;
      }
    },
    [mutation],
  );

  return { ...mutation, mutate, mutateAsync };
}
