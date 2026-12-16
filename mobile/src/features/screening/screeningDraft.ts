import { secureStorage } from "@/utils/storage";

const DRAFT_PREFIX = "seraphany.screening_draft";

function sanitizeSegment(value: string) {
  return value.trim().replace(/[^A-Za-z0-9._-]/g, "_");
}

function legacyScreeningDraftKey(code: string) {
  const safeCode = sanitizeSegment(code);
  return safeCode ? `${DRAFT_PREFIX}.${safeCode}` : "";
}

export function buildScreeningDraftKey(
  userId?: string | null,
  code?: string | null,
  version?: number | null,
) {
  if (!userId || !code || typeof version !== "number" || !Number.isFinite(version) || version <= 0) {
    return "";
  }
  const safeUser = sanitizeSegment(userId);
  const safeCode = sanitizeSegment(code);
  if (!safeUser || !safeCode) return "";
  return `${DRAFT_PREFIX}.${safeUser}.${safeCode}.v${Math.trunc(version)}`;
}

let sessionEpoch = 0;
const knownDraftKeys = new Set<string>();
const pendingWrites = new Map<string, Promise<void>>();

function parseDraftAnswers(raw: string | null): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const clean: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        clean[key] = value;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

async function purgeLegacyScreeningDraft(code?: string | null) {
  if (!code) return;
  const legacyKey = legacyScreeningDraftKey(code);
  if (!legacyKey) return;
  try {
    await secureStorage.removeItem(legacyKey);
  } catch {
    // Best-effort cleanup of legacy ownerless screening drafts.
  }
}

export async function loadScreeningDraft(params: {
  userId?: string | null;
  code?: string | null;
  version?: number | null;
}): Promise<Record<string, number>> {
  const { userId, code, version } = params;
  await purgeLegacyScreeningDraft(code);
  const key = buildScreeningDraftKey(userId, code, version);
  if (!key) return {};

  const loadEpoch = sessionEpoch;
  knownDraftKeys.add(key);
  try {
    const raw = await secureStorage.getItem(key);
    if (loadEpoch !== sessionEpoch) return {};
    return parseDraftAnswers(raw);
  } catch {
    return {};
  }
}

export function saveScreeningDraft(params: {
  userId?: string | null;
  code?: string | null;
  version?: number | null;
  answers: Record<string, number>;
}): Promise<void> {
  const key = buildScreeningDraftKey(params.userId, params.code, params.version);
  if (!key) return Promise.resolve();

  const writeEpoch = sessionEpoch;
  const payload = JSON.stringify(params.answers);
  knownDraftKeys.add(key);

  const prev = pendingWrites.get(key) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      if (writeEpoch !== sessionEpoch) return;
      await secureStorage.setItem(key, payload);
      if (writeEpoch !== sessionEpoch) {
        await secureStorage.removeItem(key).catch(() => {});
      }
    })
    .catch(() => {});

  pendingWrites.set(key, next);
  return next;
}

export function removeScreeningDraft(params: {
  userId?: string | null;
  code?: string | null;
  version?: number | null;
}): Promise<void> {
  const key = buildScreeningDraftKey(params.userId, params.code, params.version);
  if (!key) return Promise.resolve();

  knownDraftKeys.delete(key);
  const prev = pendingWrites.get(key) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() => secureStorage.removeItem(key))
    .catch(() => {});

  pendingWrites.set(key, next);
  return next;
}

export async function clearScreeningDrafts(): Promise<void> {
  sessionEpoch += 1;
  const keys = Array.from(knownDraftKeys);
  knownDraftKeys.clear();

  const deletions = keys.map((key) => {
    const prev = pendingWrites.get(key) ?? Promise.resolve();
    const cleanup = prev
      .catch(() => {})
      .then(() => secureStorage.removeItem(key))
      .catch(() => {});
    pendingWrites.set(key, cleanup);
    return cleanup;
  });

  await Promise.allSettled(deletions);
  pendingWrites.clear();
}
