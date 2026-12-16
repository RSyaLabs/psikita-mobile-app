import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import {
  isActiveConsultationContext,
  requireActiveConsultationContext,
} from "@/clinical/activeConsultation";
import {
  consultationService,
} from "@/api";
import {
  ConsultationResponseDto,
} from "@/types/api";
import type { ActiveConsultationContext } from "@/clinical/activeConsultation";
import {
  queryKeys,
} from "../useQueryKeys";
import { callWithSignal } from "./shared";

export { useConsultationLifecycle } from "./consultationLifecycle";
export {
  useConsultationAssessments,
  useSessionInstruments,
  useAssignConsultationAssessment,
  useAnswerConsultationAssessment,
  useConsultationDiagnosis,
  useCreateDiagnosis,
  useSubmitConsultationResult,
  useConsultationNotes,
} from "./consultationClinical";

/**
 * Mutation hook to conclude/finish an active consultation session
 */
export function useFinishConsultation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (context: ActiveConsultationContext) => {
      const validatedContext = requireActiveConsultationContext(context);
      if (
        validatedContext.status !== "ACTIVE"
      ) {
        throw new ApiError(
          "Sesi tidak dapat diselesaikan pada status ini",
          409,
          "CONSULTATION_NOT_ACTIVE",
        );
      }
      return consultationService.finish(validatedContext.consultationId);
    },
    onSuccess: (_result, context) => {
      const detailKey = queryKeys.consultations.detail(context.consultationId);
      queryClient.setQueryData(detailKey, _result);
      queryClient.invalidateQueries({ queryKey: queryKeys.patient.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.prescriptions.list(),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
    },
  });
}

export function useRescheduleConsultation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      consultationId,
      dto,
    }: {
      consultationId: string;
      dto: Parameters<typeof consultationService.reschedule>[1];
    }) => consultationService.reschedule(consultationId, dto),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.consultations.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.patient.all });
    },
  });
}

/**
 * Hook to retrieve consultation history with native select transformation
 */
export function useConsultations<T = ConsultationResponseDto[]>(options?: {
  select?: (data: ConsultationResponseDto[]) => T;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.consultations.list(),
    queryFn: ({ signal }) => consultationService.getConsultations(undefined, signal),
    enabled: options?.enabled ?? true,
    select: options?.select,
  });
}

/**
 * Hook to retrieve personal consultation history for the authenticated patient
 */
export function usePatientConsultations<T = ConsultationResponseDto[]>(options?: {
  status?: "UPCOMING" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "WAITING" | "FINISHED";
  select?: (data: ConsultationResponseDto[]) => T;
  enabled?: boolean;
}) {
  return useQuery({
    refetchOnMount: "always",
    staleTime: 0,
    queryKey: [...queryKeys.consultations.all, "patient", options?.status ?? "all"] as const,
    queryFn: ({ signal }) => consultationService.getPatientConsultations({ status: options?.status }, signal),
    enabled: options?.enabled ?? true,
    select: options?.select,
  });
}

/**
 * Hook to retrieve a single consultation by ID
 */
export function useConsultation(id: string, waitForEntitlement = false, refreshOnEntry = false) {
  const normalizedId = id?.trim() || "";
  return useQuery<ConsultationResponseDto>({
    queryKey: queryKeys.consultations.detail(normalizedId),
    // Preserve the server-issued context identity across status changes.
    structuralSharing: false,
    refetchOnMount: waitForEntitlement || refreshOnEntry ? "always" : true,
    refetchInterval: waitForEntitlement ? query => {
      const current = query.state.data as ConsultationResponseDto | undefined;
      return current?.status === "WAITING" && !current.hasSessionEntitlement ? 5000 : false;
    } : false,
    queryFn: ({ signal }) =>
      callWithSignal(consultationService.getById, signal, normalizedId),
    enabled: Boolean(normalizedId),
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Resolve a route lookup ID back to a server-issued context. The route value
 * is only a lookup key; it is never accepted as consultation/room context.
 */
export function useActiveConsultation(consultationId?: string, refreshOnEntry = false) {
  const normalizedId = consultationId?.trim() || "";
  const query = useConsultation(normalizedId, false, refreshOnEntry);
  const responseContext =
    query.data?.id === normalizedId
      ? query.data.activeConsultation
      : undefined;
  const context = isActiveConsultationContext(responseContext)
    ? responseContext
    : undefined;

  return { ...query, context };
}
