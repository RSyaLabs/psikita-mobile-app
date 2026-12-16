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
  callWithSignal,
} from "./shared";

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

async function findPractitionerInDirectory(
  id: string,
  signal: AbortSignal,
): Promise<PractitionerResponseDto | null> {
  const firstPage = await callWithSignal(
    practitionerService.getPractitioners,
    signal,
    { limit: 100, page: 1 },
  );
  const directMatch = firstPage.data.find((p) => p.id === id);
  if (directMatch) return directMatch;

  const totalPages = Math.min(firstPage.meta?.totalPages ?? 1, 10);
  for (let page = 2; page <= totalPages; page += 1) {
    const nextPage = await callWithSignal(
      practitionerService.getPractitioners,
      signal,
      { limit: 100, page },
    );
    const match = nextPage.data.find((p) => p.id === id);
    if (match) return match;
  }
  return null;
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
        return findPractitionerInDirectory(id, signal);
      }
      try {
        return await callWithSignal(practitionerService.getById, signal, id);
      } catch (err: unknown) {
        if ((err as { statusCode?: number })?.statusCode === 403) {
          return findPractitionerInDirectory(id, signal);
        }
        throw err;
      }
    },
    enabled: !!id,
    staleTime: 10 * 60 * 1000,
  });
}
