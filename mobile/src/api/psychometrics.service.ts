import { apiRequest } from "./client";
import { asRecordOrThrow, isRecord } from "./response";

export interface PsychometricQuestionDto {
  id: string;
  questionText: string;
  orderIndex: number;
  options: Array<{
    value: number;
    label: string;
  }>;
}

export interface PsychometricInstrumentDto {
  code: string;
  version?: number;
  title: string;
  description: string;
  category: string;
  estimatedMinutes: number;
  totalQuestions: number;
}

export interface PsychometricFormDto extends PsychometricInstrumentDto {
  questions: PsychometricQuestionDto[];
}

export interface ScoreAnswersRequestDto {
  answers: Record<string, number>;
  version?: number;
}

export interface ScoreResultResponseDto {
  typeCode: string;
  typeVersion: number;
  engineVersion: number;
  totalScore?: number | null;
  dimensionScores?: Record<string, unknown>;
  severity?: {
    code?: string;
    label?: string;
    description?: string;
  };
  hasRedFlags: boolean;
  redFlagItems: string[];
  normalizedAnswers: Record<string, number>;
}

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

const INSTRUMENT_COUNTS: Record<string, { questions: number; minutes: number }> = {
  DASS21: { questions: 21, minutes: 5 },
  "DASS-21": { questions: 21, minutes: 5 },
  PHQ9: { questions: 9, minutes: 3 },
  "PHQ-9": { questions: 9, minutes: 3 },
  GAD7: { questions: 7, minutes: 2 },
  "GAD-7": { questions: 7, minutes: 2 },
};

function normalizeInstrument(raw: Record<string, unknown>): PsychometricInstrumentDto {
  const code = String(raw.code ?? "");
  const defaults = INSTRUMENT_COUNTS[code.toUpperCase()];
  const totalQuestions =
    typeof raw.totalQuestions === "number" && raw.totalQuestions > 0
      ? raw.totalQuestions
      : defaults?.questions ?? 10;
  const estimatedMinutes =
    typeof raw.estimatedMinutes === "number" && raw.estimatedMinutes > 0
      ? raw.estimatedMinutes
      : defaults?.minutes ?? Math.max(2, Math.ceil(totalQuestions / 4));
  const dims = Array.isArray(raw.supportedDimensions)
    ? raw.supportedDimensions.map((d) => String(d)).join(", ")
    : "";

  return {
    code,
    version:
      typeof raw.version === "number" && raw.version > 0 ? raw.version : 1,
    title: String(raw.title || raw.name || code),
    description: String(raw.description || ""),
    category: String(raw.category || dims || "Skrining Klinis"),
    totalQuestions,
    estimatedMinutes,
  };
}

export interface PatientAssessmentDto {
  id: string;
  patientId: string;
  typeCode: string;
  typeVersion: number;
  status: "DRAFT" | "COMPLETED" | "CANCELLED";
  result?: ScoreResultResponseDto | null;
  createdAt: string;
  completedAt?: string | null;
}

const SEVERITY_LABEL_ID: Record<string, string> = {
  MINIMAL: "Minimal",
  MILD: "Ringan",
  MODERATE: "Sedang",
  MODERATELY_SEVERE: "Cukup Berat",
  SEVERE: "Berat",
  EXTREMELY_SEVERE: "Sangat Berat",
};

export function formatAssessmentSeverity(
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
    typeVersion: Number(r.typeVersion ?? 1),
    engineVersion: Number(r.engineVersion ?? 1),
    totalScore:
      typeof r.totalScore === "number"
        ? r.totalScore
        : r.totalScore === null
          ? null
          : undefined,
    dimensionScores: isRecord(r.dimensionScores) ? r.dimensionScores : undefined,
    severity,
    hasRedFlags: Boolean(r.hasRedFlags),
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

function parsePatientAssessment(value: unknown): PatientAssessmentDto {
  const r = asRecordOrThrow(value);
  const statusRaw = String(r.status ?? "DRAFT").toUpperCase();
  const status: PatientAssessmentDto["status"] =
    statusRaw === "COMPLETED" || statusRaw === "CANCELLED"
      ? statusRaw
      : "DRAFT";
  return {
    id: String(r.id ?? ""),
    patientId: String(r.patientId ?? ""),
    typeCode: String(r.typeCode ?? ""),
    typeVersion: Number(r.typeVersion ?? 1),
    status,
    result: parseScoreResult(r.result),
    createdAt: String(r.createdAt ?? ""),
    completedAt: typeof r.completedAt === "string" ? r.completedAt : null,
  };
}

export const psychometricsService = {
  getInstruments: async (signal?: AbortSignal): Promise<PsychometricInstrumentDto[]> => {
    const response = await apiRequest<unknown>("/psychometrics/types", {
      signal,
      adapter: (v) => v,
    });
    const list = Array.isArray(response)
      ? response
      : isRecord(response) && Array.isArray((response as any).data)
        ? ((response as any).data as unknown[])
        : [];
    return list.filter(isRecord).map(normalizeInstrument);
  },

  getInstrumentForm: async (code: string, signal?: AbortSignal): Promise<PsychometricFormDto> => {
    const canonicalCode = normalizePsychometricCode(code);
    const raw = await apiRequest<Record<string, unknown>>(
      `/psychometrics/types/${encodeURIComponent(canonicalCode)}/form`,
      {
        signal,
        adapter: (v) => (isRecord(v) ? v : {}),
      },
    );
    const sharedOptions = Array.isArray(raw.responseOptions)
      ? raw.responseOptions
          .filter(isRecord)
          .map((opt) => ({
            value: Number(opt.value ?? 0),
            label: String(opt.label ?? ""),
          }))
      : [];
    const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
    const questions: PsychometricQuestionDto[] = rawQuestions
      .filter(isRecord)
      .map((q, idx) => ({
        id: String(q.id || q.code || `q-${idx + 1}`),
        questionText: String(q.questionText || q.text || ""),
        orderIndex: Number(q.orderIndex ?? q.order ?? idx + 1),
        options: Array.isArray(q.options)
          ? q.options.filter(isRecord).map((opt) => ({
              value: Number(opt.value ?? 0),
              label: String(opt.label ?? ""),
            }))
          : sharedOptions,
      }));
    const base = normalizeInstrument({
      ...raw,
      code: raw.code ?? raw.typeCode ?? code,
      totalQuestions: raw.totalQuestions ?? questions.length,
    });
    return {
      ...base,
      questions,
    };
  },

  dryRunScore: async (
    code: string,
    dto: ScoreAnswersRequestDto,
    signal?: AbortSignal,
  ): Promise<ScoreResultResponseDto> => {
    const canonicalCode = normalizePsychometricCode(code);
    return apiRequest<ScoreResultResponseDto>(
      `/psychometrics/score/dry-run/${encodeURIComponent(canonicalCode)}`,
      {
        method: "POST",
        body: JSON.stringify(dto),
        signal,
        adapter: (v) => v as ScoreResultResponseDto,
      },
    );
  },

  listMyAssessments: async (
    signal?: AbortSignal,
  ): Promise<PatientAssessmentDto[]> => {
    const response = await apiRequest<unknown>("/patient/me/assessments", {
      signal,
      adapter: (v) => v,
    });
    const list = Array.isArray(response)
      ? response
      : isRecord(response) && Array.isArray(response.data)
        ? response.data
        : [];
    return list.map(parsePatientAssessment);
  },

  getMyAssessment: async (
    assessmentId: string,
    signal?: AbortSignal,
  ): Promise<PatientAssessmentDto> => {
    return apiRequest<PatientAssessmentDto>(
      `/patient/me/assessments/${encodeURIComponent(assessmentId)}`,
      {
        method: "GET",
        signal,
        adapter: parsePatientAssessment,
      },
    );
  },

  submitPatientAssessment: async (
    typeCode: string,
    version: number,
    answers: Record<string, number>,
  ): Promise<PatientAssessmentDto> => {
    const started = await apiRequest<PatientAssessmentDto>(
      "/patient/me/assessments",
      {
        method: "POST",
        body: JSON.stringify({
          typeCode: normalizePsychometricCode(typeCode),
          version: Number.isInteger(version) && version >= 1 ? version : 1,
        }),
        adapter: parsePatientAssessment,
      },
    );
    return apiRequest<PatientAssessmentDto>(
      `/patient/me/assessments/${encodeURIComponent(started.id)}/answers`,
      {
        method: "POST",
        body: JSON.stringify({ answers }),
        adapter: parsePatientAssessment,
      },
    );
  },
};
