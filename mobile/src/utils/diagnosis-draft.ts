import { secureStorage } from "./storage";
import { readDocumentDraft, type DocumentDraft } from "@/features/session-results/documentDraft";
import { readDecision, type FollowUpDraft } from "@/features/session-results/followUpDecision";

export type DraftPrescriptionOption = "none" | "referral" | "prescription";

export interface DraftCarePlanTask {
  id: string;
  title: string;
  frequency: string;
}

export type DiagnosisCoding = { system: "ICD10" | "DSM5"; code: string };

export interface PendingClinicalDecisionDraft {
  coding?: DiagnosisCoding;
  diagnosis: string;
  prescriptionOption: DraftPrescriptionOption;
}

export interface PendingCarePlanDraft {
  tasks: DraftCarePlanTask[];
  validUntil: string;
  pendingTitle: string;
  pendingFrequency: string;
}

export interface DiagnosisDraft {
  coding?: DiagnosisCoding;
  subjective?: string;
  objective?: string;
  diagnosis: string;
  advice: string;
  followUp: FollowUpDraft;
  document?: DocumentDraft;
  prescriptionOption: DraftPrescriptionOption;
  carePlanTasks: DraftCarePlanTask[];
  carePlanValidUntil: string;
  pendingClinicalDecision?: PendingClinicalDecisionDraft;
  pendingCarePlan?: PendingCarePlanDraft;
  updatedAt?: number;
}

export const EMPTY_DIAGNOSIS_DRAFT: DiagnosisDraft = {
  diagnosis: "",
  advice: "",
  followUp: readDecision(null),
  prescriptionOption: "none",
  carePlanTasks: [],
  carePlanValidUntil: "",
};

/**
 * In-memory synchronous draft store paired with best-effort device persistence
 * so practitioner edits survive sub-view switches, route jumps, and app restarts.
 */
export const diagnosisDraftStore = new Map<string, DiagnosisDraft>();
const pendingReads = new Map<string, Promise<DiagnosisDraft | null>>();
const pendingWrites = new Map<string, Promise<boolean>>();

function sanitizeStorageKey(draftKey: string): string {
  const safe = draftKey.replace(/[^A-Za-z0-9._-]/g, "_");
  return `seraphany.diagnosis_draft.${safe || "default"}`;
}

function isValidPrescriptionOption(v: unknown): v is DraftPrescriptionOption {
  return v === "none" || v === "referral" || v === "prescription";
}

function readCoding(value: unknown): DiagnosisCoding | undefined {
  if (!value || typeof value !== "object" || !("system" in value) ||
      (value.system !== "ICD10" && value.system !== "DSM5") ||
      !("code" in value) || typeof value.code !== "string" || !value.code.trim()) return;
  return { system: value.system, code: value.code.trim() };
}

function readPendingClinicalDecision(
  raw: unknown,
): PendingClinicalDecisionDraft | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.diagnosis !== "string") return undefined;
  return {
    coding: readCoding(rec.coding),
    diagnosis: rec.diagnosis,
    prescriptionOption: isValidPrescriptionOption(rec.prescriptionOption)
      ? rec.prescriptionOption
      : "none",
  };
}

function normalizeTaskList(tasksRaw: unknown): DraftCarePlanTask[] {
  if (!Array.isArray(tasksRaw)) return [];
  return tasksRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id : `task-${idx}`,
      title: typeof item.title === "string" ? item.title : "",
      frequency: typeof item.frequency === "string" ? item.frequency : "",
    }))
    .filter((t) => Boolean(t.title.trim()));
}

function readPendingCarePlan(raw: unknown): PendingCarePlanDraft | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  return {
    tasks: normalizeTaskList(rec.tasks),
    validUntil: typeof rec.validUntil === "string" ? rec.validUntil : "",
    pendingTitle: typeof rec.pendingTitle === "string" ? rec.pendingTitle : "",
    pendingFrequency:
      typeof rec.pendingFrequency === "string" ? rec.pendingFrequency : "",
  };
}

function normalizeDraft(raw: unknown): DiagnosisDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.advice !== "string" || typeof rec.diagnosis !== "string") return null;
  const carePlanTasks = normalizeTaskList(rec.carePlanTasks);

  return {
    coding: readCoding(rec.coding),
    subjective: typeof rec.subjective === "string" ? rec.subjective : undefined,
    objective: typeof rec.objective === "string" ? rec.objective : undefined,
    diagnosis: typeof rec.diagnosis === "string" ? rec.diagnosis : "",
    advice: typeof rec.advice === "string" ? rec.advice : "",
    followUp: readDecision(rec.followUp, rec.needFollowUp),
    document: readDocumentDraft(rec.document),
    prescriptionOption: isValidPrescriptionOption(rec.prescriptionOption)
      ? rec.prescriptionOption
      : "none",
    carePlanTasks,
    carePlanValidUntil:
      typeof rec.carePlanValidUntil === "string" ? rec.carePlanValidUntil : "",
    pendingClinicalDecision: readPendingClinicalDecision(rec.pendingClinicalDecision),
    pendingCarePlan: readPendingCarePlan(rec.pendingCarePlan),
    updatedAt: typeof rec.updatedAt === "number" ? rec.updatedAt : undefined,
  };
}

function queueDraftWrite(draftKey: string, write: () => Promise<void>) {
  const storageKey = sanitizeStorageKey(draftKey);
  const pending = Promise.resolve(pendingWrites.get(storageKey))
    .then(write)
    .then(() => true, () => false);
  pendingWrites.set(storageKey, pending);
  void pending.then(() => {
    if (pendingWrites.get(storageKey) === pending) pendingWrites.delete(storageKey);
  });
  return pending;
}

export async function persistDiagnosisDraft(
  draftKey: string,
  draft: DiagnosisDraft,
  mode: "explicit" | "autosave" = "explicit",
): Promise<boolean> {
  const stamped: DiagnosisDraft = {
    ...draft,
    updatedAt: draft.updatedAt ?? Date.now(),
  };
  pendingReads.delete(draftKey);
  diagnosisDraftStore.set(draftKey, stamped);
  return queueDraftWrite(draftKey, async () => {
    if (mode === "autosave" && diagnosisDraftStore.get(draftKey) !== stamped) return;
    await secureStorage.setItem(sanitizeStorageKey(draftKey), JSON.stringify(stamped));
  });
}

export async function loadPersistedDiagnosisDraft(
  draftKey: string,
): Promise<DiagnosisDraft | null> {
  const cached = diagnosisDraftStore.get(draftKey);
  if (cached) return cached;
  const existing = pendingReads.get(draftKey);
  if (existing) return existing;
  const storageKey = sanitizeStorageKey(draftKey);
  // With no cached draft, the only pending operation is removal.
  if (pendingWrites.has(storageKey)) return null;

  const read = secureStorage.getItem(storageKey).then(raw => {
    if (pendingReads.get(draftKey) !== read) return diagnosisDraftStore.get(draftKey) ?? null;
    if (raw === null) return null;
    const parsed = normalizeDraft(JSON.parse(raw));
    if (!parsed) throw new Error("Draf tidak dapat dibaca.");
    diagnosisDraftStore.set(draftKey, parsed);
    return parsed;
  }).catch(() => {
    if (pendingReads.get(draftKey) !== read) return diagnosisDraftStore.get(draftKey) ?? null;
    throw new Error("Draf tidak dapat dibaca.");
  });
  pendingReads.set(draftKey, read);
  try {
    return await read;
  } finally {
    if (pendingReads.get(draftKey) === read) pendingReads.delete(draftKey);
  }
}

export async function clearDiagnosisDraft(draftKey: string): Promise<void> {
  pendingReads.delete(draftKey);
  diagnosisDraftStore.delete(draftKey);
  await queueDraftWrite(draftKey, () =>
    secureStorage.removeItem(sanitizeStorageKey(draftKey)),
  );
}

export async function clearLoadedDrafts() {
  const keys = new Set([...diagnosisDraftStore.keys(), ...pendingReads.keys()]);
  await Promise.all(Array.from(keys, clearDiagnosisDraft));
}
