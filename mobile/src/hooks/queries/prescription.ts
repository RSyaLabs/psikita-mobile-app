import {
  useQuery,
} from "@tanstack/react-query";
import {
  prescriptionService,
} from "@/api";
import {
  queryKeys,
} from "../useQueryKeys";

/**
 * prescription & referral facility queries.
 * Patient digital prescriptions are fetched via `usePatientResults` (`GET /patient/me/results`)
 * because `GET /prescriptions` is restricted to clinical/admin roles.
 */

/**
 * Hook to search nearest hospitals & psychiatric facilities
 */
export function useNearestFacilities(
  params?: {
    latitude?: number;
    longitude?: number;
    limit?: number;
  },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [
      ...queryKeys.referrals.all,
      "nearest-facilities",
      params?.latitude,
      params?.longitude,
      params?.limit,
    ] as const,
    queryFn: ({ signal }) =>
      prescriptionService.getNearestFacilities(params, signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 60 * 1000,
  });
}
