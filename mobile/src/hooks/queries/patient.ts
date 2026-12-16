import { useMemo } from "react";
import { ApiError } from "@/api/client";
import {
  useQuery,
  useQueries,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  patientService,
} from "@/api";
import {
  UpdatePatientDto,
  CreatePatientDto,
} from "@/types/api";
import {
  queryKeys,
} from "../useQueryKeys";

/**
 * patient queries.
 *
 * Moved verbatim out of the former single-file useApiQueries.ts.
 */

import {
  callWithSignal,
} from "./shared";

/**
 * Hook to retrieve current logged-in patient profile
 */
export function usePatientProfile(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.patient.me(),
    enabled: options?.enabled ?? true,
    queryFn: ({ signal }) =>
      callWithSignal(patientService.getMyProfile, signal),
  });
}

/**
 * Mutation hook for creating a new patient profile
 */
export function useCreatePatientProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreatePatientDto) => patientService.createProfile(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.patient.me() });
    },
  });
}

/**
 * Mutation hook for updating patient profile
 */
export function useUpdatePatientProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      patientId,
      dto,
    }: {
      patientId: string;
      dto: UpdatePatientDto;
    }) => patientService.updateProfile(patientId, dto),
    onSuccess: async profile => {
      const key = queryKeys.patient.me();
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      const current = queryClient.getQueryData<{ id: string }>(key);
      if (current?.id === profile.id) queryClient.setQueryData(key, profile);
    },
  });
}

/**
 * Hook to retrieve all finished consultation results (advice, referrals, prescription codes)
 * via GET /patient/me/results.
 */
export function usePatientResults(options?: { enabled?: boolean; waitForId?: string }) {
  const watchedId = options?.enabled === false ? undefined : options?.waitForId;
  const fastUntil = useMemo(() => watchedId ? Date.now() + 60_000 : 0, [watchedId]);
  return useQuery<Awaited<ReturnType<typeof patientService.getMyResults>>>({
    queryKey: queryKeys.patient.results(),
    staleTime: 0,
    refetchOnMount: "always",
    refetchIntervalInBackground: false,
    refetchInterval: query => {
      if (!watchedId || query.state.data?.some(item => item.consultationId === watchedId)) return false;
      if (query.state.status === "error") return 30_000;
      return Date.now() < fastUntil ? 3_000 : 15_000;
    },
    enabled: options?.enabled ?? true,
    queryFn: ({ signal }) => patientService.getMyResults(signal),
  });
}

/**
 * Hook to retrieve specific consultation result detail
 */
export function usePatientResultDetail(consultationId?: string) {
  return useQuery({
    queryKey: queryKeys.patient.resultDetail(consultationId ?? ""),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
    queryFn: ({ signal }) =>
      patientService.getResultDetail(consultationId!, signal),
    enabled: Boolean(consultationId),
  });
}

/**
 * Retrieve patient profile by ID (used by practitioners in session/cases/diagnosis).
 */
function retryPatientDetail(failureCount: number, error: unknown) {
  return failureCount === 0 && error instanceof ApiError && error.statusCode === 503;
}

export function usePatient(patientId?: string) {
  const normalizedId = patientId?.trim() || "";
  return useQuery({
    queryKey: queryKeys.patient.detail(normalizedId),
    queryFn: ({ signal }) => patientService.getById(normalizedId, signal),
    enabled: Boolean(normalizedId),
    staleTime: 10 * 60 * 1000,
    retry: retryPatientDetail,
  });
}

/**
 * Batch-resolve unique patient IDs into cached PatientResponseDto records so
 * practitioner lists render real patient names ("Nadia Putri", "Sari Dewi") instead of "#0101".
 */
export function usePatientsMap(patientIds: Array<string | undefined | null>) {
  const uniqueIds = Array.from(
    new Set(
      patientIds
        .map((id) => (typeof id === "string" ? id.trim() : ""))
        .filter(Boolean),
    ),
  );

  const results = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: queryKeys.patient.detail(id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        patientService.getById(id, signal),
      staleTime: 10 * 60 * 1000,
      retry: retryPatientDetail,
    })),
  });

  const patientsById: Record<string, Awaited<ReturnType<typeof patientService.getById>>> = {};
  uniqueIds.forEach((id, idx) => {
    const data = results[idx]?.data;
    if (data) {
      patientsById[id] = data;
    }
  });

  const getPatientName = (id?: string | null, explicitName?: string | null) => {
    if (explicitName && explicitName.trim()) return explicitName.trim();
    const cleanId = id?.trim() || "";
    const resolved = cleanId ? patientsById[cleanId]?.fullName : undefined;
    if (resolved && resolved.trim()) return resolved.trim();
    return cleanId ? `Pasien #${cleanId.slice(-4)}` : "Pasien";
  };

  return { patientsById, getPatientName };
}
