import { bookingSchema, parseSlots, followUpSchema, FollowUpDto } from "@/features/follow-up/contracts";
export type { FollowUpDto } from "@/features/follow-up/contracts";
import { apiRequest } from "./client";
import { isRecord, withQueryParams } from "./response";

export interface FollowUpSlotDto {
  id: string;
  date: string;
  timezone: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

async function listFollowUps(signal?: AbortSignal, status?: FollowUpDto["status"]) {
  const path = status ? withQueryParams("/follow-ups/me", { status }) : "/follow-ups/me";
  const response = await apiRequest<unknown>(path, { signal, adapter: v => v });
  const rows = followUpSchema.array().parse(isRecord(response) && "data" in response ? response.data : response);
  if (status && rows.some(row => row.status !== status)) {
    throw new Error("Status jadwal berubah. Muat ulang jadwal.");
  }
  return rows;
}

export const followUpService = {
  getMyFollowUps: async (signal?: AbortSignal): Promise<FollowUpDto[]> => {
    const rows = await listFollowUps(signal);
    if (rows.length) return rows;

    // Core 4.2.1 can apply status IS NULL when the filter is omitted.
    // Preserve terminal states too. Never publish a partial list on failure.
    const byId = new Map<string, FollowUpDto>();
    const statuses = followUpSchema.shape.status.options;
    for (let i = 0; i < statuses.length; i += 3) {
      const batch = await Promise.all(statuses.slice(i, i + 3).map(status => listFollowUps(signal, status)));
      for (const row of batch.flat()) {
        if (byId.has(row.id)) throw new Error("Status jadwal berubah. Muat ulang jadwal.");
        byId.set(row.id, row);
      }
    }
    return Array.from(byId.values());
  },

  // A missing billing-orders/current response does not imply a new consultation.
  hasScheduledConsultation: async (consultationId: string, signal?: AbortSignal) => {
    const rows = await Promise.all([
      listFollowUps(signal, "BOOKED"),
      listFollowUps(signal, "CONFIRMED"),
    ]);
    return rows.flat().some(row => row.consultationId === consultationId);
  },

  hasIssuedRecommendation: async (originId: string, signal: AbortSignal) =>
    (await listFollowUps(signal, "ISSUED")).some(row => row.originConsultationId === originId),

  getBookedSlot: async (consultationId: string, signal?: AbortSignal) => {
    const rows = await listFollowUps(signal, "BOOKED");
    const matches = rows.filter(row => row.consultationId === consultationId &&
      row.originConsultationId !== consultationId);
    return matches.length === 1 ? matches[0] : null;
  },

  getFollowUpSlots: async (
    followUpId: string,
    date?: string,
    signal?: AbortSignal,
    reschedulePractitionerId?: string,
  ): Promise<FollowUpSlotDto[]> => {
    const searchDate = date || new Date().toISOString().slice(0, 10);
    const path = withQueryParams(reschedulePractitionerId
      ? `/practitioner/${encodeURIComponent(reschedulePractitionerId)}/schedules`
      : `/follow-ups/${encodeURIComponent(followUpId)}/slots`, { date: searchDate });
    const response = await apiRequest<unknown>(path, { signal, adapter: (v) => v });
    return parseSlots(response, searchDate);
  },

  bookFollowUpSlot: async (
    followUpId: string,
    slotStart: string,
  ) => {
    if (!/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:\d{2})$/.test(slotStart) || !Number.isFinite(Date.parse(slotStart))) {
      throw new Error("Pilih waktu yang tersedia.");
    }
    const deterministicSlotKey = Date.parse(slotStart);
    const response = await apiRequest<unknown>(`/follow-ups/${encodeURIComponent(followUpId)}/book`, {
      method: "POST",
      headers: {
        "Idempotency-Key": `book-${followUpId}-${deterministicSlotKey}`,
      },
      body: JSON.stringify({ slotStart }),
      adapter: (v) => v,
    });
    return bookingSchema.parse(response);
  },

  /** Release a booked follow-up slot before consultation starts. */
  releaseFollowUpSlot: async (followUpId: string, consultationId: string): Promise<void> => {
    await apiRequest<void>(`/follow-ups/${encodeURIComponent(followUpId.trim())}/release`, {
      method: "POST",
      headers: { "Idempotency-Key": `release-${followUpId}-${consultationId}` },
      adapter: () => undefined,
    });
  },
};
