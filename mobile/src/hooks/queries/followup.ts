import { useQuery } from "@tanstack/react-query";
import {
  followUpService,
  FollowUpDto,
  FollowUpSlotDto,
} from "@/api/followup.service";
import { queryKeys } from "../useQueryKeys";
import { callWithSignal } from "./shared";

export function useMyFollowUps() {
  return useQuery<FollowUpDto[]>({
    queryKey: queryKeys.followUps.my(),
    queryFn: ({ signal }) => callWithSignal(followUpService.getMyFollowUps, signal),
    staleTime: 60 * 1000,
  });
}

export function useFollowUpSlots(followUpId?: string, date?: string) {
  return useQuery<FollowUpSlotDto[]>({
    queryKey: [...queryKeys.followUps.slots(followUpId ?? ""), date ?? ""] as const,
    queryFn: ({ signal }) =>
      followUpId
        ? followUpService.getFollowUpSlots(followUpId, date, signal)
        : Promise.resolve([]),
    enabled: Boolean(followUpId),
    staleTime: 60 * 1000,
  });
}
