import { asRecordOrThrow, isRecord } from "../response";
import type { PsychometricQuestionDto, PsychometricInstrumentDto, ScoreResultResponseDto, PatientAssessmentDto } from "@/types/psychometrics";

const INSTRUMENT_CODE_ALIASES: Record<string, string> = {
  "DASS-21": "DASS21",
  DASS21: "DASS21",
  "PHQ-9": "PHQ9",
  PHQ9: "PHQ9",
  "GAD-7": "GAD7",
  GAD7: "GAD7",
};

export function normalizePsychometricCode(code: string): string {
  const upper = code.trim().toUpperCase();
  return INSTRUMENT_CODE_ALIASES[upper] || upper.replace(/[^A-Z0-9_]/g, "");
}

export function normalizeInstrument(raw: Record<string, unknown>): PsychometricInstrumentDto {
  const code = String(raw.code ?? raw.typeCode ?? "").trim();
  const version = raw.version ?? raw.typeVersion;
  const dims = Array.isArray(raw.supportedDimensions)
    ? raw.supportedDimensions.map((d) => String(d)).join(", ")
    : "";

  return {
    code,
    version:
      positiveInteger(version),
    title: String(raw.title || raw.name || code),
    description: String(raw.description || ""),
    category: String(raw.category || dims || "Skrining Klinis"),
    totalQuestions: typeof raw.totalQuestions === "number" && Number.isInteger(raw.totalQuestions) &&
      raw.totalQuestions > 0 ? raw.totalQuestions : undefined,
    estimatedMinutes: typeof raw.estimatedMinutes === "number" && Number.isFinite(raw.estimatedMinutes) &&
      raw.estimatedMinutes > 0 ? raw.estimatedMinutes : undefined,
  };
}

const SEVERITY_LABEL_ID: Record<string, string> = {
  MINIMAL: "Minimal",
  MILD: "Ringan",
  MODERATE: "Sedang",
  MODERATELY_SEVERE: "Cukup Berat",
  SEVERE: "Berat",
  EXTREMELY_SEVERE: "Sangat Berat",
};

function formatAssessmentSeverity(
  severity?: Record<string, unknown> | null,
): string {
  if (!severity) return "Selesai";
  const labelCandidate =
    typeof severity.label === "string"
      ? severity.label
      : typeof severity.depression === "string"
        ? severity.depression
        : typeof severity.anxiety === "string"
          ? severity.anxiety
          : typeof severity.stress === "string"
            ? severity.stress
            : "";
  if (!labelCandidate) return "Selesai";
  return SEVERITY_LABEL_ID[labelCandidate.toUpperCase()] || labelCandidate;
}

function parseScoreResult(raw: unknown): ScoreResultResponseDto | null {
  if (raw == null) return null;
  const r = asRecordOrThrow(raw);
  const severityRaw = isRecord(r.severity) ? r.severity : undefined;
  const severity: ScoreResultResponseDto["severity"] = severityRaw
    ? {
        ...(typeof severityRaw.code === "string" ? { code: severityRaw.code } : {}),
        ...(typeof severityRaw.label === "string" ? { label: severityRaw.label } : {}),
        ...(typeof severityRaw.description === "string"
          ? { description: severityRaw.description }
          : {}),
        ...(typeof severityRaw.stress === "string" ||
        typeof severityRaw.anxiety === "string" ||
        typeof severityRaw.depression === "string"
          ? {
              code: String(
                severityRaw.depression ??
                  severityRaw.anxiety ??
                  severityRaw.stress,
              ),
              label: formatAssessmentSeverity(severityRaw),
            }
          : {}),
      }
    : undefined;
  return {
    typeCode: String(r.typeCode ?? ""),
    typeVersion: positiveInteger(r.typeVersion),
    engineVersion: positiveInteger(r.engineVersion),
    totalScore:
      typeof r.totalScore === "number"
        ? r.totalScore
        : r.totalScore === null
          ? null
          : undefined,
    dimensionScores: isRecord(r.dimensionScores) ? r.dimensionScores : undefined,
    severity,
    hasRedFlags: typeof r.hasRedFlags === "boolean" ? r.hasRedFlags : undefined,
    redFlagItems: Array.isArray(r.redFlagItems)
      ? r.redFlagItems.map((item: unknown) => String(item))
      : [],
    normalizedAnswers: isRecord(r.normalizedAnswers)
      ? Object.fromEntries(
          Object.entries(r.normalizedAnswers).map(([k, v]) => [k, Number(v)]),
        )
      : {},
  };
}

export function parsePatientAssessment(value: unknown): PatientAssessmentDto {
  const r = asRecordOrThrow(value);
  const status = String(r.status ?? "").toUpperCase();
  if (status !== "COMPLETED" && status !== "CANCELLED" && status !== "DRAFT") {
    throw new Error("Status tes belum tersedia.");
  }
  return {
    id: String(r.id ?? ""),
    patientId: String(r.patientId ?? ""),
    typeCode: String(r.typeCode ?? ""),
    typeVersion: positiveInteger(r.typeVersion),
    status,
    result: parseScoreResult(r.result),
    createdAt: String(r.createdAt ?? ""),
    completedAt: typeof r.completedAt === "string" ? r.completedAt : null,
  };
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

function parseOptions(raw: unknown): PsychometricQuestionDto["options"] {
  if (!Array.isArray(raw) || !raw.length) throw new Error("Pilihan jawaban belum tersedia.");
  const values = new Set<number>();
  return raw.map(item => {
    const option = asRecordOrThrow(item);
    const value = option.value;
    if (typeof value !== "number" || !Number.isFinite(value) || values.has(value) ||
        typeof option.label !== "string" || !option.label.trim()) {
      throw new Error("Pilihan jawaban belum lengkap.");
    }
    values.add(value);
    return { value, label: option.label };
  });
}

export function parseQuestions(raw: Record<string, unknown>): PsychometricQuestionDto[] {
  if (!Array.isArray(raw.questions) || !raw.questions.length) throw new Error("Tes belum tersedia.");
  const ids = new Set<string>();
  return raw.questions.map((item, index) => {
    const question = asRecordOrThrow(item);
    const id = String(question.id ?? question.code ?? "").trim();
    const text = question.questionText ?? question.text;
    if (!id || ids.has(id) || typeof text !== "string" || !text.trim()) {
      throw new Error("Pertanyaan belum lengkap.");
    }
    ids.add(id);
    return {
      id,
      questionText: text,
      orderIndex: Number(question.orderIndex ?? question.order ?? index + 1),
      options: parseOptions(question.optionsOverride ?? question.options ?? raw.responseOptions),
    };
  });
}
