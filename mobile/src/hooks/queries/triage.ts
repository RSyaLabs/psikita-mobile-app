import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  isTerminalConsultationStatus,
} from "@/clinical/activeConsultation";
import {
  matchingService,
  triageService,
} from "@/api";
import {
  queryKeys,
} from "../useQueryKeys";
import {
  callWithSignal,
  getJitteredInterval,
} from "./shared";

/**
 * Hook to query patient waiting room status with Smart Jittered Polling
 */
export function useWaitingRoomStatus(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.matching.waitingRoom(),
    queryFn: ({ signal }) =>
      callWithSignal(matchingService.getMyWaitingRoomStatus, signal),
    enabled: options?.enabled ?? true,
    retry: false,
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const status = (query.state.data as any)?.status;
      if (
        isTerminalConsultationStatus(status) ||
        status === "MATCHED" ||
        status === "CLAIMED" ||
        status === "AUTO_ALLOCATED" ||
        status === "CANCELLED"
      ) {
        return false;
      }
      return getJitteredInterval(12000); // 10-14s dengan jitter
    },
    refetchIntervalInBackground: false,
  });
}

/**
 * Fetch matching request detail (to resolve assignedPractitionerId on AUTO_ALLOCATED / CLAIMED)
 */
export function useMatchingRequest(matchingRequestId?: string) {
  const normalizedId = matchingRequestId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.matching.detail(normalizedId),
    queryFn: ({ signal }) =>
      callWithSignal(matchingService.getMatchingRequest, signal, normalizedId),
    enabled: Boolean(normalizedId),
    retry: false,
  });
}

export function useTriageAssessment(id?: string) {
  const normalizedId = id?.trim() || "";
  return useQuery({
    queryKey: queryKeys.triage.detail(normalizedId),
    queryFn: ({ signal }) =>
      callWithSignal(triageService.getById, signal, normalizedId),
    enabled: Boolean(normalizedId),
  });
}

/**
 * Mutation hook for submitting patient triage assessment
 */
export function useSubmitTriage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: import("@/types/api").SubmitTriageDto) =>
      triageService.submitTriage(dto),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.triage.detail(data.id), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.triage.queue() });
    },
  });
}

/**
 * Hook to query live matching offers for practitioners with Smart Jittered Polling
 */
export function useMatchingOffers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.matching.offers(),
    queryFn: ({ signal }) =>
      callWithSignal(matchingService.getMyOffers, signal),
    enabled: options?.enabled ?? true,
    refetchInterval: (query) =>
      query.state.status === "error" ? false : getJitteredInterval(10000),
    refetchIntervalInBackground: false,
  });
}

/**
 * Mutation hook for claiming matching request
 */
export function useClaimMatching() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (matchingRequestId: string) =>
      matchingService.claimMatchingRequest(matchingRequestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.matching.offers() });
      queryClient.invalidateQueries({ queryKey: queryKeys.triage.queue() });
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
    },
  });
}

export function useConsultationTriageHistory(
  consultationId?: string,
  options?: { enabled?: boolean },
) {
  const normalizedId = typeof consultationId === "string" ? consultationId.trim() : "";
  return useQuery({
    queryKey: queryKeys.triage.consultationHistory(normalizedId || "none"),
    queryFn: ({ signal }) =>
      triageService.getConsultationTriageHistory(normalizedId, signal),
    enabled: Boolean(normalizedId) && (options?.enabled ?? true),
    staleTime: 60 * 1000,
  });
}
