import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  psychometricsService,
  PsychometricInstrumentDto,
  PsychometricFormDto,
  PatientAssessmentDto,
} from "@/api/psychometrics.service";
import { queryKeys } from "../useQueryKeys";
import { callWithSignal } from "./shared";

export function usePsychometricInstruments() {
  return useQuery<PsychometricInstrumentDto[]>({
    queryKey: queryKeys.psychometrics.instruments(),
    queryFn: ({ signal }) => callWithSignal(psychometricsService.getInstruments, signal),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePsychometricForm(code?: string, version?: number) {
  return useQuery<PsychometricFormDto | null>({
    queryKey: [...queryKeys.psychometrics.form(code ?? ""), version ?? "current"],
    queryFn: ({ signal }) =>
      code ? psychometricsService.getInstrumentForm(code, signal, version) : Promise.resolve(null),
    enabled: !!code,
  });
}

export function useMyAssessments(options?: { enabled?: boolean }) {
  return useQuery<PatientAssessmentDto[]>({
    queryKey: queryKeys.psychometrics.myAssessments(),
    queryFn: ({ signal }) =>
      callWithSignal(psychometricsService.listMyAssessments, signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
  });
}

export function useSubmitPatientAssessment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      typeCode,
      version,
      answers,
    }: {
      typeCode: string;
      version: number;
      answers: Record<string, number>;
    }) =>
      psychometricsService.submitPatientAssessment(typeCode, version, answers),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.psychometrics.myAssessments(),
      });
    },
  });
}
