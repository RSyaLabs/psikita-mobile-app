export const MAX_FOLLOW_UP_REASON_LENGTH = 500;

export type FollowUpDraft = {
  required?: boolean;
  durationMinutes?: 30 | 60;
  days: string;
  reason: string;
};

export function readDecision(raw: unknown, legacy?: unknown): FollowUpDraft {
  const data = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  return {
    required: typeof data.required === "boolean" ? data.required :
      typeof legacy === "boolean" ? legacy : undefined,
    durationMinutes: data.durationMinutes === 30 || data.durationMinutes === 60
      ? data.durationMinutes : undefined,
    days: typeof data.days === "string" ? data.days : "",
    reason: typeof data.reason === "string" ? data.reason : "",
  };
}

export function followUpPayload(draft: FollowUpDraft, reasonRequired: boolean) {
  if (draft.required === undefined) return null;
  if (!draft.required) {
    const reason = draft.reason.trim();
    if ((reasonRequired || reason) && reason.length < 10) return null;
    if (reason.length > MAX_FOLLOW_UP_REASON_LENGTH) return null;
    return { required: false, ...(reason ? { reason } : {}) };
  }
  const windowDays = Number(draft.days);
  if (!draft.durationMinutes || !/^\d{1,2}$/.test(draft.days) || windowDays < 1 || windowDays > 60) return null;
  return { required: true, durationMinutes: draft.durationMinutes, windowDays };
}
