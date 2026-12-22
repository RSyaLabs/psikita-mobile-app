import { followUpPayload, type FollowUpDraft } from "@/features/session-results/followUpDecision";
import { validAdvice } from "@/features/session-results/publication";
import type { CompleteSessionResultViewProps } from "./CompleteSessionResultView";

type Requirements = Pick<CompleteSessionResultViewProps, "clinicalNote" | "initialDiagnosis" |
  "advice" | "followUp" | "reasonRequired" | "alertsReady" | "documentReady" | "prescriptionOption">;

function followUpPrompt(draft: FollowUpDraft, reasonRequired: boolean) {
  if (followUpPayload(draft, reasonRequired)) return null;
  if (draft.required === undefined) return "Pilih apakah pasien perlu sesi lanjutan";
  if (!draft.required) return "Lengkapi alasan tanpa sesi lanjutan (10–500 karakter)";
  if (!draft.durationMinutes) return "Pilih durasi sesi lanjutan";
  return "Isi masa berlaku rekomendasi (1–60 hari)";
}

export function resultProgress(input: Requirements) {
  const note = input.clinicalNote;
  const notePrompt = !note ? null : !note.reported.trim() ? "Isi keluhan yang disampaikan pasien"
    : !note.observed.trim() ? "Isi observasi praktisi" : null;
  const hasDiagnosis = Boolean(input.initialDiagnosis?.trim());
  const prompts = {
    alerts: input.alertsReady ? null : "Periksa peringatan klinis",
    notes: notePrompt,
    diagnosis: hasDiagnosis ? null : "Isi diagnosis atau asesmen",
    document: input.documentReady ? null : input.prescriptionOption === "referral" ? "Periksa rujukan" : "Periksa resep",
    advice: validAdvice(input.advice) ? null : "Tulis saran untuk pasien (5–4.000 karakter)",
    followUp: followUpPrompt(input.followUp, input.reasonRequired),
  };
  const documentRequired = (input.prescriptionOption ?? "none") !== "none";
  const sections = (Object.keys(prompts) as Array<keyof typeof prompts>)
    .filter(section => section !== "document" || documentRequired);
  const missing = sections.filter(section => prompts[section] !== null);
  const first = missing[0];
  return {
    documentRequired,
    hasDiagnosis,
    noteReady: notePrompt === null,
    count: sections.length - missing.length,
    total: sections.length,
    next: first ? { section: first, label: prompts[first]! } : null,
  };
}
