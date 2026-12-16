import { useQuery } from "@tanstack/react-query";
import {
  followUpService,
  FollowUpDto,
  FollowUpSlotDto,
} from "@/api/followup.service";
import { queryKeys } from "../useQueryKeys";
import { callWithSignal } from "./shared";

export function useMyFollowUps(options?: { enabled?: boolean; watchBookings?: boolean }) {
  return useQuery<FollowUpDto[]>({
    queryKey: queryKeys.followUps.my(),
    queryFn: ({ signal }) => callWithSignal(followUpService.getMyFollowUps, signal),
    staleTime: 0,
    retry: false,
    enabled: options?.enabled ?? true,
    refetchIntervalInBackground: false,
    refetchInterval: query => {
      if (!options?.watchBookings || !query.state.data?.some(item =>
        item.status === "BOOKED",
      )) return false;
      return query.state.status === "error" ? 30000 : 10000;
    },
  });
}

export function useFollowUpSlots(followUpId?: string, date?: string, reschedulePractitionerId?: string) {
  return useQuery<FollowUpSlotDto[]>({
    queryKey: [...queryKeys.followUps.slots(followUpId ?? ""), date ?? "", reschedulePractitionerId ?? ""] as const,
    queryFn: ({ signal }) =>
      followUpId
        ? followUpService.getFollowUpSlots(followUpId, date, signal, reschedulePractitionerId)
        : Promise.resolve([]),
    enabled: Boolean(followUpId),
    staleTime: 60 * 1000,
  });
}
