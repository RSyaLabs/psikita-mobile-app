import { z } from "zod";
import { apiRequest } from "./client";
import { collectionAdapter, requireServerId } from "./response";

const identifier = z.string().trim().min(1);
const alertSchema = z.object({
  id: identifier,
  patientId: identifier,
  consultationId: identifier.nullable(),
  ruleId: identifier.nullish(),
  message: z.string().trim().min(1),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  status: z.enum(["OPEN", "ACKNOWLEDGED", "RESOLVED", "DISMISSED"]),
  createdAt: z.string().refine(value => Number.isFinite(Date.parse(value))),
});
export type CdssAlertDto = z.infer<typeof alertSchema>;

export const cdssService = {
  async getPatientAlerts(patientId: string, signal?: AbortSignal): Promise<CdssAlertDto[]> {
    const id = requireServerId(patientId, "patientId");
    return apiRequest(`/cdss/patients/${encodeURIComponent(id)}/alerts`, {
      signal,
      adapter: value => {
        const alerts = collectionAdapter(row => alertSchema.parse(row))(value);
        if (alerts.some(item => item.patientId !== id) ||
            new Set(alerts.map(item => item.id)).size !== alerts.length) {
          throw new Error("Peringatan belum dapat dipastikan.");
        }
        return alerts;
      },
    });
  },

  async acknowledgeAlert(alert: CdssAlertDto, reason: string) {
    const current = alertSchema.extend({
      consultationId: identifier, status: z.literal("OPEN"), severity: z.literal("CRITICAL"),
    }).parse(alert);
    const resolutionNote = z.string().trim().min(1).max(2000).parse(reason);
    return apiRequest(`/cdss/alerts/${encodeURIComponent(current.id)}/acknowledge`, {
      method: "POST",
      body: JSON.stringify({ resolutionNote }),
      adapter: value => {
        const saved = alertSchema.parse(value);
        if (saved.id !== current.id || saved.patientId !== current.patientId ||
            saved.consultationId !== current.consultationId || saved.status !== "ACKNOWLEDGED" ||
            saved.severity !== current.severity ||
            !z.object({ acknowledgementReason: z.literal(resolutionNote) }).safeParse(value).success) {
          throw new Error("Konfirmasi belum dapat dipastikan.");
        }
        return saved;
      },
    });
  },
};
