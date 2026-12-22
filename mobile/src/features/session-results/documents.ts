import { usableDocument } from "./documentPolicy";
import { medicationIdSchema, prescriptionConsultationIdSchema } from "./documentDraft";
import { z } from "zod";
import { apiRequest } from "@/api/client";
import { collectionAdapter, withQueryParams } from "@/api/response";

export type DocumentKind = "prescription" | "referral";
export interface DocumentScope {
  consultationId: string;
  practitionerId: string;
  patientId: string;
  kind: DocumentKind;
}

const text = z.string().trim().min(1);
const choice = z.object({ id: text, name: text });
const item = z.object({
  medicationId: medicationIdSchema, dosage: text, frequency: text, duration: text,
  refill: z.number().int().nonnegative(), instructions: text.optional(), indication: text.optional(),
});
const referral = z.object({
  destinationInstitutionId: text, reasonId: text, priority: z.boolean(),
});
export type Submission =
  | { kind: "prescription"; items: z.infer<typeof item>[] }
  | { kind: "referral"; referral: z.infer<typeof referral> };

const reasonEntry = choice.extend({ description: z.string().nullish() });
const reasonCatalog = reasonEntry.array().refine(rows => new Set(rows.map(row => row.id)).size === rows.length);

export function getReferralReasons(signal: AbortSignal) {
  return apiRequest<z.infer<typeof reasonCatalog>>("/referral/reasons", {
    signal,
    adapter: value => reasonCatalog.parse(collectionAdapter(row => row)(value)),
  });
}

export function searchCatalog(scope: DocumentScope, term: string, signal: AbortSignal) {
  const medicines = scope.kind === "prescription";
  const path = medicines
    ? withQueryParams("/medications", { search: term, limit: 20 })
    : withQueryParams("/referral/nearest-facilities", {
        patientId: text.parse(scope.patientId), city: term.trim() || undefined, limit: 20,
      });
  return apiRequest<z.infer<typeof choice>[]>(path, { signal, adapter: collectionAdapter(value => choice.parse(value)) });
}

function documentPath(scope: DocumentScope) {
  return scope.kind === "prescription" ? "/prescriptions"
    : `/consultation/${encodeURIComponent(text.parse(scope.consultationId))}/referral`;
}

function parseRecord(scope: DocumentScope, value: unknown) {
  const base = z.object({ id: text, consultationId: z.literal(scope.consultationId) });
  if (scope.kind === "prescription") {
    const rx = base.extend({
      patientId: z.literal(scope.patientId), practitionerId: z.literal(scope.practitionerId),
      status: text, expiresAt: text.optional(), items: z.array(z.object({ medication: choice })).min(1),
    }).parse(value);
    return { id: rx.id, status: rx.status, expiresAt: rx.expiresAt };
  }
  const saved = base.extend({ currentStatus: text }).parse(value);
  return { id: saved.id, status: saved.currentStatus };
}

export async function findDocument(scope: DocumentScope, signal?: AbortSignal) {
  const path = documentPath(scope);
  const records = await apiRequest(scope.kind === "prescription"
    ? withQueryParams(path, { consultationId: scope.consultationId })
    : path, {
      signal, adapter: collectionAdapter(value => parseRecord(scope, value)),
    });
  return records.find(record => usableDocument(scope.kind, record))
    ?? records[0] ?? null;
}

export async function issueDocument(scope: DocumentScope, input: Submission) {
  if (scope.kind !== input.kind) throw new Error("Pilihan dokumen berubah.");
  const payload = input.kind === "prescription"
    ? { consultationId: prescriptionConsultationIdSchema.parse(scope.consultationId), items: item.array().min(1).parse(input.items) }
    : referral.parse(input.referral);
  return apiRequest(documentPath(scope), {
    method: "POST", body: JSON.stringify(payload), adapter: value => parseRecord(scope, value),
  });
}
