import { useContext } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { AuthContext } from "@/hooks/useAuth";
import {
  practitionerService,
} from "@/api";
import {
  PractitionerResponseDto,
} from "@/types/api";
import {
  queryKeys,
} from "../useQueryKeys";

/**
 * practitioner queries.
 *
 * Moved verbatim out of the former single-file useApiQueries.ts.
 */

import {
  PractitionerListParams,
  PractitionerListResult,
  toCompatibleListResult,
  callWithSignal,
} from "./shared";

/**
 * Hook to list available practitioners with native structural sharing (select option)
 */
export function usePractitioners<T = PractitionerListResult>(
  filters?: PractitionerListParams,
  options?: {
    select?: (data: PractitionerListResult) => T;
  },
) {
  return useQuery({
    queryKey: queryKeys.practitioner.list(filters),
    queryFn: async ({ signal }) =>
      toCompatibleListResult(
        await callWithSignal(
          practitionerService.getPractitioners,
          signal,
          filters,
        ),
      ),
    staleTime: 3 * 60 * 1000,
    placeholderData: (previousData) => previousData,
    select: options?.select,
  });
}

/**
 * Hook to get current logged-in practitioner profile
 */
export function usePractitionerProfile(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.practitioner.me(),
    queryFn: ({ signal }) =>
      callWithSignal(practitionerService.getMyProfile, signal),
    enabled: options?.enabled ?? true,
  });
}

/**
 * Mutation hook for practitioner toggling availability status with OPTIMISTIC UPDATE
 * UI toggle berubah seketika (0ms), otomatis rollback jika koneksi gagal
 */
export function useChangeAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      practitionerId,
      status,
    }: {
      practitionerId: string;
      status: "AVAILABLE" | "ON_LEAVE" | "SUSPENDED" | "INACTIVE";
    }) => practitionerService.changeAvailability(practitionerId, status),
    onMutate: async ({ status }) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.practitioner.me(),
      });
      const prevProfile = queryClient.getQueryData<PractitionerResponseDto>(
        queryKeys.practitioner.me(),
      );

      if (prevProfile) {
        queryClient.setQueryData<PractitionerResponseDto>(
          queryKeys.practitioner.me(),
          {
            ...prevProfile,
            availabilityStatus: status,
          },
        );
      }

      return { prevProfile };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevProfile) {
        queryClient.setQueryData(
          queryKeys.practitioner.me(),
          context.prevProfile,
        );
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.practitioner.all });
    },
  });
}

/**
 * Hook to retrieve a specific practitioner by ID.
 * When signed in as a patient (or if RBAC returns 403), reads from the public
 * practitioner directory so patient screens never trigger a 403 console error.
 */
export function usePractitioner(id?: string) {
  const authContext = useContext(AuthContext);
  const role = authContext?.user?.role;
  return useQuery({
    queryKey: [...queryKeys.practitioner.detail(id), role ?? "anon"] as const,
    queryFn: async ({ signal }) => {
      if (!id) return null;
      if (role === "patient") {
        const list = await callWithSignal(
          practitionerService.getPractitioners,
          signal,
          { limit: 100 },
        );
        return list.data.find((p) => p.id === id) ?? null;
      }
      try {
        return await callWithSignal(practitionerService.getById, signal, id);
      } catch (err: unknown) {
        if ((err as { statusCode?: number })?.statusCode === 403) {
          const list = await callWithSignal(
            practitionerService.getPractitioners,
            signal,
            { limit: 100 },
          );
          return list.data.find((p) => p.id === id) ?? null;
        }
        throw err;
      }
    },
    enabled: !!id,
    staleTime: 10 * 60 * 1000,
  });
}

export function usePractitionerCompetencyProfile(
  practitionerId?: string,
  options?: { enabled?: boolean },
) {
  const id = practitionerId?.trim() || "";
  return useQuery({
    queryKey: [...queryKeys.practitioner.detail(id), "competency"] as const,
    queryFn: async ({ signal }) => {
      try {
        return await practitionerService.getCompetencyProfile(id, signal);
      } catch (err: unknown) {
        if ((err as { statusCode?: number })?.statusCode === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: Boolean(id) && (options?.enabled ?? true),
    retry: false,
    staleTime: 10 * 60 * 1000,
  });
}

export function useUpdatePractitionerCompetencyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      practitionerId,
      dto,
    }: {
      practitionerId: string;
      dto: Record<string, unknown>;
    }) => practitionerService.updateCompetencyProfile(practitionerId, dto),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.practitioner.detail(vars.practitionerId),
      });
    },
  });
}
