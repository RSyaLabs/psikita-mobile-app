import { z } from "zod";
import { apiRequest, noContentAdapter, zodAdapter } from "@/api/client";

const page = z.object({
  unreadCount: z.number().int().nonnegative(),
  nextCursor: z.string().nullish(),
  items: z.array(z.object({
    entityType: z.string().nullish().catch(undefined),
    entityId: z.string().nullish().catch(undefined),
    data: z.object({
      action: z.string().nullish(),
      consultationId: z.string().nullish(),
    }).nullish().catch(undefined),
    id: z.string().min(1), title: z.string(), body: z.string(), readAt: z.string().nullish(),
  })),
});

const preferences = z.object({
  preferences: z.array(z.object({
    category: z.string().min(1), pushEnabled: z.boolean(), inAppEnabled: z.boolean(),
  })),
});

export function loadInbox(cursor: string, signal: AbortSignal) {
  const query = cursor ? "?cursor=" + encodeURIComponent(cursor) : "";
  return apiRequest("/notifications" + query, { signal, adapter: zodAdapter(page) });
}

export function markRead(id: string) {
  return apiRequest("/notifications/" + encodeURIComponent(id) + "/read", {
    method: "PATCH", adapter: noContentAdapter,
  });
}

export function loadPreferences(signal: AbortSignal) {
  return apiRequest("/notification-preferences", { signal, adapter: zodAdapter(preferences) });
}

export const optionalInApp = new Set(["PROMOTION", "COMMUNITY"]);

export async function changePreference(input: {
  category: string; field: "pushEnabled" | "inAppEnabled"; enabled: boolean;
}) {
  const { category, field, enabled } = input;
  if (field === "inAppEnabled" && !enabled && !optionalInApp.has(category)) {
    throw new Error("Notifikasi ini diperlukan untuk layanan.");
  }
  return apiRequest("/notification-preferences/" + encodeURIComponent(category), {
    method: "PATCH", body: JSON.stringify({ [field]: enabled }), adapter: noContentAdapter,
  });
}
