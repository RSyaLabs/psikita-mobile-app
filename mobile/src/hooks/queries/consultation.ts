import { useCallback, useEffect, useRef } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
  type MutateOptions,
} from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import {
  isActiveConsultationContext,
  requireActiveConsultationContext,
} from "@/clinical/activeConsultation";
import {
  notesService,
  consultationService,
} from "@/api";
import {
  ConsultationResponseDto,
} from "@/types/api";
import type { ActiveConsultationContext } from "@/clinical/activeConsultation";
import {
  queryKeys,
} from "../useQueryKeys";

/**
 * consultation queries.
 *
 * Moved verbatim out of the former single-file useApiQueries.ts.
 */

import {
  callWithSignal,
} from "./shared";

export function useCreateConsultation() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (dto: import("@/types/api").CreateConsultationDto) =>
      consultationService.create(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.matching.all });
    },
  });
  // Creating a consultation is a write with real consequences, and a render-time
  // isDisabled is not a latch: two taps in the same frame, before React re-renders,
  // both reach the mutation. This matches the other guarded writes in this file.
  const pendingRef = useRef(false);

  const mutate = useCallback(
    (
      dto: import("@/types/api").CreateConsultationDto,
      options?: MutateOptions<
        ConsultationResponseDto,
        Error,
        import("@/types/api").CreateConsultationDto
      >,
    ) => {
      if (pendingRef.current) return;
      pendingRef.current = true;
      mutation.mutate(dto, {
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

  return { ...mutation, mutate };
}

/**
 * Mutation hook to conclude/finish an active consultation session
 */
export function useFinishConsultation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (context: ActiveConsultationContext) => {
      const validatedContext = requireActiveConsultationContext(context);
      if (
        validatedContext.status !== "ACTIVE" &&
        validatedContext.status !== "WAITING"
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
      queryClient.invalidateQueries({ queryKey: detailKey });
      queryClient.invalidateQueries({ queryKey: queryKeys.patient.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.prescriptions.list(),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
    },
  });
}

export function useJoinConsultation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (consultationId: string) => consultationService.join(consultationId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.consultations.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
    },
  });
}

export function useLeaveConsultation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (consultationId: string) => consultationService.leave(consultationId),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.consultations.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
    },
  });
}

/**
 * Manage HTTP consultation room lifecycle: POST /join on entry, periodic /heartbeat while open, and /leave on exit.
 */
export function useConsultationLifecycle(
  consultationId?: string,
  status?: string,
  enabled = true,
) {
  const queryClient = useQueryClient();
  const normalizedId = consultationId?.trim() || "";
  const isLiveStatus = status === "WAITING" || status === "ACTIVE";

  useEffect(() => {
    if (!enabled || !normalizedId || !isLiveStatus) return;

    let stopped = false;
    void consultationService
      .join(normalizedId)
      .then((updated) => {
        if (!stopped) {
          queryClient.setQueryData(queryKeys.consultations.detail(updated.id), updated);
        }
      })
      .catch(() => {
        // Ignore idempotent / already-active join responses gracefully
      });

    const intervalId = setInterval(() => {
      if (stopped) return;
      void consultationService
        .heartbeat(normalizedId)
        .then((res: unknown) => {
          if (stopped || !res || typeof res !== "object") return;
          const nextStatus = (res as { status?: unknown }).status;
          if (nextStatus === "FINISHED" || nextStatus === "CANCELLED") {
            queryClient.invalidateQueries({
              queryKey: queryKeys.consultations.detail(normalizedId),
            });
            queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
          }
        })
        .catch(() => {});
    }, 25000);

    return () => {
      stopped = true;
      clearInterval(intervalId);
      void consultationService.leave(normalizedId).catch(() => {});
    };
  }, [enabled, isLiveStatus, normalizedId, queryClient]);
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

export function useConsultationAssessments(
  consultationId?: string,
  options?: { enabled?: boolean },
) {
  const normalizedId = consultationId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.consultations.assessments(normalizedId || "none"),
    queryFn: ({ signal }) =>
      callWithSignal(consultationService.getAssessments, signal, normalizedId),
    enabled: Boolean(normalizedId) && (options?.enabled ?? true),
    staleTime: 15 * 1000,
  });
}

export function useAssignConsultationAssessment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      consultationId,
      dto,
    }: {
      consultationId: string;
      dto: { typeCode: string; version: number };
    }) => consultationService.assignAssessment(consultationId, dto),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.consultations.assessments(vars.consultationId),
      });
    },
  });
}

export function useAnswerConsultationAssessment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      consultationId,
      assessmentId,
      answers,
    }: {
      consultationId: string;
      assessmentId: string;
      answers: Record<string, number>;
    }) => consultationService.answerAssessment(consultationId, assessmentId, answers),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.consultations.assessments(vars.consultationId),
      });
    },
  });
}

export function useConsultationDiagnosis(
  consultationId?: string,
  options?: { enabled?: boolean },
) {
  const normalizedId = consultationId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.consultations.diagnosis(normalizedId || "none"),
    queryFn: ({ signal }) =>
      callWithSignal(consultationService.getDiagnosis, signal, normalizedId),
    enabled: Boolean(normalizedId) && (options?.enabled ?? true),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useCreateDiagnosis() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      consultationId,
      dto,
    }: {
      consultationId: string;
      dto: Parameters<typeof consultationService.createDiagnosis>[1];
    }) => {
      try {
        return await consultationService.createDiagnosis(consultationId, dto);
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 409) {
          return await consultationService.updateDiagnosis(consultationId, dto);
        }
        throw err;
      }
    },
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.consultations.detail(vars.consultationId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.consultations.diagnosis(vars.consultationId),
      });
    },
  });
}

export function useSubmitConsultationResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      consultationId,
      dto,
    }: {
      consultationId: string;
      dto: Parameters<typeof consultationService.submitResult>[1];
    }) => consultationService.submitResult(consultationId, dto),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.consultations.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.consultations.detail(updated.id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.consultations.diagnosis(updated.id),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.carePlan.byConsultation(updated.id),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.patient.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.practitioner.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.payout.all });
      queryClient.invalidateQueries({ queryKey: ["careEpisodes"] });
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
    queryKey: [...queryKeys.consultations.all, "patient", options?.status ?? "all"] as const,
    queryFn: ({ signal }) => consultationService.getPatientConsultations({ status: options?.status }, signal),
    enabled: options?.enabled ?? true,
    select: options?.select,
  });
}

/**
 * Hook to retrieve a single consultation by ID
 */
export function useConsultation(id: string) {
  const normalizedId = id?.trim() || "";
  return useQuery({
    queryKey: queryKeys.consultations.detail(normalizedId),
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
export function useActiveConsultation(consultationId?: string) {
  const normalizedId = consultationId?.trim() || "";
  const query = useConsultation(normalizedId);
  const responseContext =
    query.data?.id === normalizedId
      ? query.data.activeConsultation
      : undefined;
  const context = isActiveConsultationContext(responseContext)
    ? responseContext
    : undefined;

  return { ...query, context };
}

/**
 * Hook to retrieve clinical notes (SOAP) for a consultation
 */
export function useConsultationNotes(
  consultationId: string,
  options?: { enabled?: boolean },
) {
  const normalizedId = consultationId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.consultations.notes(normalizedId),
    queryFn: ({ signal }) =>
      callWithSignal(
        notesService.getNotesByConsultation,
        signal,
        normalizedId,
      ),
    enabled: Boolean(normalizedId) && (options?.enabled ?? true),
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to retrieve WebRTC STUN/TURN ICE servers configuration
 */
export function useIceServers(roomId?: string, options?: { enabled?: boolean }) {
  const normalizedRoomId = roomId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.consultations.iceServers(normalizedRoomId),
    queryFn: ({ signal }) =>
      callWithSignal(consultationService.getIceServers, signal, normalizedRoomId),
    enabled: Boolean(normalizedRoomId) && (options?.enabled ?? true),
    staleTime: 5 * 60 * 1000,
  });
}
