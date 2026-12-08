import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { careEpisodeService } from "@/api/care-episode.service";

export function useMyCareEpisodes(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["careEpisodes", "me"] as const,
    queryFn: ({ signal }) => careEpisodeService.listMine(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
  });
}

export function usePractitionerCareEpisodes(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["careEpisodes", "practitioner", "me"] as const,
    queryFn: ({ signal }) => careEpisodeService.listPractitionerMine(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
  });
}

export function useCareEpisode(episodeId?: string) {
  return useQuery({
    queryKey: ["careEpisodes", "detail", episodeId ?? ""] as const,
    queryFn: ({ signal }) => careEpisodeService.getById(episodeId!, signal),
    enabled: Boolean(episodeId),
    staleTime: 60 * 1000,
  });
}

export function useCloseCareEpisode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      episodeId,
      reason,
    }: {
      episodeId: string;
      reason: string;
    }) => careEpisodeService.close(episodeId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["careEpisodes"] });
    },
  });
}
