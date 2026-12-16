import { apiRequest } from "./client";
import { ApiError, asRecordOrUndefined, requireServerId } from "./response";
import type { WaitingRoomStatusDto, MatchingResponseDto, MatchingOfferDto, MatchingOfferBriefDto } from "@/types/api";
import {
  waitingRoomAdapter,
  matchingResponseAdapter,
  matchingOffersAdapter,
} from "./adapters/matching";

export { clearTrustedMatchingConsultationContexts, isTrustedMatchingConsultationContext } from "./adapters/matching";

export const matchingService = {
  async getMyWaitingRoomStatus(
    signal?: AbortSignal,
  ): Promise<WaitingRoomStatusDto | null> {
    try {
      return await apiRequest<WaitingRoomStatusDto>("/matching-requests/waiting-room/me", {
        adapter: waitingRoomAdapter,
        signal,
      });
    } catch (error) {
      // null is a confirmed empty queue. undefined means the query has not completed.
      if (error instanceof ApiError && error.statusCode === 404 &&
          error.error === "MATCHING_REQUEST_NOT_FOUND") return null;
      throw error;
    }
  },

  /** Fetch detail of a matching request (e.g. assignedPractitionerId when AUTO_ALLOCATED/CLAIMED). */
  async getMatchingRequest(
    matchingRequestId: string,
    signal?: AbortSignal,
  ): Promise<MatchingResponseDto> {
    const normalizedId = requireServerId(
      matchingRequestId,
      "matchingRequestId",
    );
    return apiRequest<MatchingResponseDto>(
      `/matching-requests/${encodeURIComponent(normalizedId)}`,
      {
        adapter: matchingResponseAdapter(normalizedId),
        signal,
      },
    );
  },

  /** Claim the exact matching request returned by the server/queue. */
  async claimMatchingRequest(
    matchingRequestId: string,
  ): Promise<MatchingResponseDto> {
    const normalizedId = requireServerId(
      matchingRequestId,
      "matchingRequestId",
    );
    return apiRequest<MatchingResponseDto>(
      `/matching-requests/${encodeURIComponent(normalizedId)}/claim`,
      {
        method: "POST",
        adapter: matchingResponseAdapter(normalizedId),
      },
    );
  },

  /** Fetch anonymized clinical brief for a matching offer. */
  async getMatchingRequestBrief(
    matchingRequestId: string,
    signal?: AbortSignal,
  ): Promise<{ tier: string; brief: MatchingOfferBriefDto }> {
    const normalizedId = requireServerId(
      matchingRequestId,
      "matchingRequestId",
    );
    return apiRequest<{ tier: string; brief: MatchingOfferBriefDto }>(
      `/matching-requests/${encodeURIComponent(normalizedId)}/brief`,
      {
        signal,
        adapter: (value) => {
          const rec = asRecordOrUndefined(value) ?? {};
          const rawBrief = asRecordOrUndefined(rec.brief) ?? {};
          return {
            tier: typeof rec.tier === "string" ? rec.tier : "ANONYMIZED",
            brief: rawBrief as MatchingOfferBriefDto,
          };
        },
      },
    );
  },

  /** Fetch live matching offers waiting for the authenticated practitioner. */
  async getMyOffers(signal?: AbortSignal): Promise<MatchingOfferDto[]> {
    return apiRequest<MatchingOfferDto[]>("/matching-requests/offers/me", {
      adapter: matchingOffersAdapter,
      signal,
    });
  },

  /** Cancel a pending matching request for the patient. */
  async cancelMatchingRequest(
    matchingRequestId: string,
  ): Promise<MatchingResponseDto> {
    const normalizedId = requireServerId(
      matchingRequestId,
      "matchingRequestId",
    );
    return apiRequest<MatchingResponseDto>(
      `/matching-requests/${encodeURIComponent(normalizedId)}/cancel`,
      {
        method: "POST",
        adapter: matchingResponseAdapter(normalizedId),
      },
    );
  },
};
