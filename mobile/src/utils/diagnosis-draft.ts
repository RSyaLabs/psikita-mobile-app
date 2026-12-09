import { secureStorage } from "./storage";

export type DraftPrescriptionOption = "none" | "referral" | "prescription";

export interface DraftCarePlanTask {
  id: string;
  title: string;
  frequency: string;
}

export interface DiagnosisDraft {
  diagnosis: string;
  advice: string;
  needFollowUp: boolean;
  prescriptionOption: DraftPrescriptionOption;
  carePlanTasks: DraftCarePlanTask[];
  carePlanValidUntil: string;
  updatedAt?: number;
}

export const EMPTY_DIAGNOSIS_DRAFT: DiagnosisDraft = {
  diagnosis: "",
  advice: "",
  needFollowUp: true,
  prescriptionOption: "none",
  carePlanTasks: [],
  carePlanValidUntil: "",
};

/**
 * In-memory synchronous draft store paired with best-effort device persistence
 * so practitioner edits survive sub-view switches, route jumps, and app restarts.
 */
export const diagnosisDraftStore = new Map<string, DiagnosisDraft>();

function sanitizeStorageKey(draftKey: string): string {
  const safe = draftKey.replace(/[^A-Za-z0-9._-]/g, "_");
  return `seraphany.diagnosis_draft.${safe || "default"}`;
}

function isValidPrescriptionOption(v: unknown): v is DraftPrescriptionOption {
  return v === "none" || v === "referral" || v === "prescription";
}

function normalizeDraft(raw: unknown): DiagnosisDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const tasksRaw = Array.isArray(rec.carePlanTasks) ? rec.carePlanTasks : [];
  const carePlanTasks: DraftCarePlanTask[] = tasksRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id : `task-${idx}`,
      title: typeof item.title === "string" ? item.title : "",
      frequency: typeof item.frequency === "string" ? item.frequency : "",
    }))
    .filter((t) => Boolean(t.title.trim()));

  return {
    diagnosis: typeof rec.diagnosis === "string" ? rec.diagnosis : "",
    advice: typeof rec.advice === "string" ? rec.advice : "",
    needFollowUp: typeof rec.needFollowUp === "boolean" ? rec.needFollowUp : true,
    prescriptionOption: isValidPrescriptionOption(rec.prescriptionOption)
      ? rec.prescriptionOption
      : "none",
    carePlanTasks,
    carePlanValidUntil:
      typeof rec.carePlanValidUntil === "string" ? rec.carePlanValidUntil : "",
    updatedAt: typeof rec.updatedAt === "number" ? rec.updatedAt : undefined,
  };
}

export function hasNonEmptyDiagnosisDraft(draft: DiagnosisDraft): boolean {
  return Boolean(
    draft.diagnosis.trim() ||
      draft.advice.trim() ||
      !draft.needFollowUp ||
      draft.prescriptionOption !== "none" ||
      draft.carePlanTasks.length > 0 ||
      draft.carePlanValidUntil.trim(),
  );
}

export function saveDiagnosisDraftSync(
  draftKey: string,
  draft: DiagnosisDraft,
): void {
  const stamped: DiagnosisDraft = {
    ...draft,
    updatedAt: draft.updatedAt ?? Date.now(),
  };
  diagnosisDraftStore.set(draftKey, stamped);
}

export async function persistDiagnosisDraft(
  draftKey: string,
  draft: DiagnosisDraft,
): Promise<void> {
  const stamped: DiagnosisDraft = {
    ...draft,
    updatedAt: draft.updatedAt ?? Date.now(),
  };
  diagnosisDraftStore.set(draftKey, stamped);
  try {
    await secureStorage.setItem(
      sanitizeStorageKey(draftKey),
      JSON.stringify(stamped),
    );
  } catch {
    // Keep in-memory draft intact even if SecureStore write fails or hits quota
  }
}

export async function loadPersistedDiagnosisDraft(
  draftKey: string,
): Promise<DiagnosisDraft | null> {
  const cached = diagnosisDraftStore.get(draftKey);
  if (cached) return cached;
  try {
    const raw = await secureStorage.getItem(sanitizeStorageKey(draftKey));
    if (!raw) return null;
    const parsed = normalizeDraft(JSON.parse(raw));
    if (!parsed) return null;
    diagnosisDraftStore.set(draftKey, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function clearDiagnosisDraft(draftKey: string): Promise<void> {
  diagnosisDraftStore.delete(draftKey);
  try {
    await secureStorage.removeItem(sanitizeStorageKey(draftKey));
  } catch {
    // Ignore storage cleanup errors
  }
}
