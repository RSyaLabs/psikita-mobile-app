import { apiRequest } from "./client";
import { isRecord } from "./response";

export interface CdssAlertDto {
  id: string;
  patientId: string;
  ruleId: string;
  ruleTitle?: string;
  severity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  category?: string;
  message: string;
  recommendations: string[];
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
  createdAt: string;
}

export interface CdssEvaluatePayload {
  patientId: string;
  consultationId?: string;
  observedSymptoms?: string[];
  gadScore?: number;
  phqScore?: number;
}

export interface CdssInsightDto {
  evaluatedSeverity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  suggestedDiagnoses: Array<{
    code: string;
    description: string;
    confidenceScore: number;
  }>;
  alerts: CdssAlertDto[];
  cautionNotes: string[];
}

export const cdssService = {
  getAlerts: async (signal?: AbortSignal): Promise<CdssAlertDto[]> => {
    const response = await apiRequest<unknown>("/cdss/alerts", { signal, adapter: (v) => v });
    if (Array.isArray(response)) {
      return response as CdssAlertDto[];
    }
    if (isRecord(response) && Array.isArray((response as any).data)) {
      return (response as any).data as CdssAlertDto[];
    }
    return [];
  },

  getPatientAlerts: async (patientId: string, signal?: AbortSignal): Promise<CdssAlertDto[]> => {
    const response = await apiRequest<unknown>(`/cdss/patients/${patientId}/alerts`, { signal, adapter: (v) => v });
    if (Array.isArray(response)) {
      return response as CdssAlertDto[];
    }
    if (isRecord(response) && Array.isArray((response as any).data)) {
      return (response as any).data as CdssAlertDto[];
    }
    return [];
  },

  evaluatePatientContext: async (payload: CdssEvaluatePayload): Promise<CdssInsightDto> => {
    const metrics: Record<string, number> = {};
    if (typeof payload.phqScore === "number") metrics.phq9_score = payload.phqScore;
    if (typeof payload.gadScore === "number") metrics.gad7_score = payload.gadScore;
    return apiRequest<CdssInsightDto>("/cdss/evaluate", {
      method: "POST",
      body: JSON.stringify({
        metrics,
        subjectRef: { type: "patient", id: payload.patientId },
        ...(payload.consultationId
          ? { contextRef: { type: "consultation", id: payload.consultationId } }
          : {}),
      }),
      adapter: (raw) => {
        if (!isRecord(raw)) {
          return {
            evaluatedSeverity: "LOW",
            suggestedDiagnoses: [],
            alerts: [],
            cautionNotes: [],
          };
        }
        const rawAlerts = Array.isArray(raw.alerts) ? raw.alerts.filter(isRecord) : [];
        const alerts: CdssAlertDto[] = rawAlerts.map((a, idx) => {
          const sev = String(a.severity ?? "LOW").toUpperCase();
          return {
            id: String(a.id ?? `alert-${idx + 1}`),
            patientId: String(a.patientId ?? payload.patientId),
            ruleId: String(a.ruleId ?? ""),
            ruleTitle: typeof a.ruleTitle === "string" ? a.ruleTitle : undefined,
            severity:
              sev === "CRITICAL"
                ? "CRITICAL"
                : sev === "HIGH"
                  ? "HIGH"
                  : sev === "MEDIUM" || sev === "MODERATE"
                    ? "MODERATE"
                    : "LOW",
            category: typeof a.category === "string" ? a.category : undefined,
            message: String(a.message ?? ""),
            recommendations: Array.isArray(a.recommendations)
              ? a.recommendations.map(String)
              : [],
            status:
              a.status === "ACKNOWLEDGED" || a.status === "RESOLVED"
                ? a.status
                : "OPEN",
            createdAt: String(a.createdAt ?? ""),
          };
        });
        const maxSev = alerts.some((a) => a.severity === "CRITICAL")
          ? "CRITICAL"
          : alerts.some((a) => a.severity === "HIGH")
            ? "HIGH"
            : alerts.some((a) => a.severity === "MODERATE")
              ? "MODERATE"
              : (raw.evaluatedSeverity as CdssInsightDto["evaluatedSeverity"]) || "LOW";
        const recs = Array.isArray(raw.recommendations)
          ? raw.recommendations.map((r) =>
              isRecord(r) ? String(r.message ?? r.title ?? JSON.stringify(r)) : String(r),
            )
          : Array.isArray(raw.cautionNotes)
            ? raw.cautionNotes.map(String)
            : [];
        return {
          evaluatedSeverity: maxSev,
          suggestedDiagnoses: Array.isArray(raw.suggestedDiagnoses)
            ? (raw.suggestedDiagnoses as CdssInsightDto["suggestedDiagnoses"])
            : [],
          alerts,
          cautionNotes: recs,
        };
      },
    });
  },

  acknowledgeAlert: async (
    alertId: string,
    resolutionNote = "Dikonfirmasi oleh praktisi melalui aplikasi mobile.",
  ): Promise<{ success: boolean }> => {
    return apiRequest<{ success: boolean }>(`/cdss/alerts/${alertId}/acknowledge`, {
      method: "POST",
      body: JSON.stringify({ resolutionNote }),
      adapter: (v) => (isRecord(v) ? (v as any) : { success: true }),
    });
  },

  resolveAlert: async (
    alertId: string,
    resolutionNote = "Diselesaikan oleh praktisi melalui aplikasi mobile.",
  ): Promise<{ success: boolean }> => {
    return apiRequest<{ success: boolean }>(`/cdss/alerts/${alertId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ resolutionNote }),
      adapter: (v) => (isRecord(v) ? (v as any) : { success: true }),
    });
  },
};
