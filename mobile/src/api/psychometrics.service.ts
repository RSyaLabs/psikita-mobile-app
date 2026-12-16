import { apiRequest } from "./client";
import { isRecord, withQueryParams } from "./response";
import { parseQuestions, normalizeInstrument, parsePatientAssessment, normalizePsychometricCode } from "./adapters/psychometrics";
import type { PsychometricInstrumentDto, PsychometricFormDto, ScoreAnswersRequestDto, ScoreResultResponseDto, PatientAssessmentDto } from "@/types/psychometrics";

export type { PsychometricQuestionDto, PsychometricInstrumentDto, PsychometricFormDto, ScoreAnswersRequestDto, ScoreResultResponseDto, PatientAssessmentDto } from "@/types/psychometrics";
export { normalizePsychometricCode };

export const psychometricsService = {
  getInstruments: async (signal?: AbortSignal): Promise<PsychometricInstrumentDto[]> => {
    const response = await apiRequest<unknown>("/psychometrics/types", {
      signal,
      adapter: (v) => v,
    });
    const list = Array.isArray(response)
      ? response
      : isRecord(response) && Array.isArray(response.data)
        ? response.data
        : [];
    return list.filter(isRecord).map(normalizeInstrument);
  },

  getInstrumentForm: async (code: string, signal?: AbortSignal, version?: number): Promise<PsychometricFormDto> => {
    const canonicalCode = normalizePsychometricCode(code);
    const raw = await apiRequest<Record<string, unknown>>(
      withQueryParams(`/psychometrics/types/${encodeURIComponent(canonicalCode)}/form`, { version }),
      {
        signal,
        adapter: (v) => (isRecord(v) ? v : {}),
      },
    );
    if (version != null && raw.version !== version) {
      throw new Error("Versi pertanyaan tidak sesuai dengan permintaan praktisi.");
    }
    const questions = parseQuestions(raw);
    const returnedCode = raw.code ?? raw.typeCode;
    if (typeof returnedCode === "string" && normalizePsychometricCode(returnedCode) !== canonicalCode) {
      throw new Error("Pertanyaan tidak sesuai dengan tes yang dipilih.");
    }
    const base = normalizeInstrument({
      ...raw,
      code: raw.code ?? raw.typeCode ?? code,
      totalQuestions: questions.length,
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
    if (!Number.isInteger(version) || version < 1) throw new Error("Tes belum tersedia.");
    const started = await apiRequest<PatientAssessmentDto>(
      "/patient/me/assessments",
      {
        method: "POST",
        body: JSON.stringify({
          typeCode: normalizePsychometricCode(typeCode),
          version,
        }),
        adapter: parsePatientAssessment,
      },
    );
    if (!started.id.trim() || started.status !== "DRAFT" ||
        normalizePsychometricCode(started.typeCode) !== normalizePsychometricCode(typeCode) ||
        (started.typeVersion != null && started.typeVersion !== version)) {
      throw new Error("Tes belum dapat dikonfirmasi. Muat ulang tes.");
    }
    const saved = await apiRequest<PatientAssessmentDto>(
      `/patient/me/assessments/${encodeURIComponent(started.id)}/answers`,
      {
        method: "POST",
        body: JSON.stringify({ answers }),
        adapter: parsePatientAssessment,
      },
    );
    if (saved.id !== started.id || saved.patientId !== started.patientId ||
        normalizePsychometricCode(saved.typeCode) !== normalizePsychometricCode(typeCode) ||
        saved.typeVersion !== version) {
      throw new Error("Hasil tes belum dapat dikonfirmasi. Periksa riwayat tes.");
    }
    return saved;
  },
};
