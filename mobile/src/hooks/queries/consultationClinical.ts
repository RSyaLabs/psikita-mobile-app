import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { consultationService, notesService } from "@/api";
import { saveDiagnosis } from "@/features/session-results/diagnosis";
import { queryKeys } from "../useQueryKeys";
import { callWithSignal } from "./shared";

export function useConsultationAssessments(
  consultationId?: string,
  options?: { enabled?: boolean; live?: boolean },
) {
  const normalizedId = consultationId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.consultations.assessments(normalizedId || "none"),
    queryFn: ({ signal }) =>
      callWithSignal(consultationService.getAssessments, signal, normalizedId),
    enabled: Boolean(normalizedId) && (options?.enabled ?? true),
    staleTime: 15 * 1000,
    refetchInterval: options?.live ? 10000 : false,
    refetchIntervalInBackground: false,
  });
}

export function useSessionInstruments(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...queryKeys.consultations.assessments(id || "none"), "instruments"],
    enabled: Boolean(id) && enabled,
    queryFn: ({ signal }) => consultationService.getAssessmentInstruments(id!, undefined, signal),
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

export function useDeclineConsultationAssessment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { consultationId: string; assessmentId: string; reason: string }) =>
      consultationService.declineAssessment(input.consultationId, input.assessmentId, input.reason),
    onSuccess: (_, { consultationId, assessmentId }) => {
      const queryKey = queryKeys.consultations.assessments(consultationId);
      client.setQueryData<Awaited<ReturnType<typeof consultationService.getAssessments>>>(
        queryKey, records => records?.map(record => record.id === assessmentId
          ? { ...record, status: "DECLINED" } : record),
      );
      void client.invalidateQueries({ queryKey });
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
      return saveDiagnosis(consultationService, consultationId, dto);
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
  return useMutation({
    mutationFn: ({
      consultationId,
      dto,
    }: {
      consultationId: string;
      dto: Parameters<typeof consultationService.submitResult>[1];
    }) => consultationService.submitResult(consultationId, dto),
  });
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
