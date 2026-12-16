import type { CdssAlertDto } from "@/api/cdss.service";

export function reviewSessionAlerts(
  data: CdssAlertDto[] | undefined,
  patientId: string | undefined,
  consultationId: string | undefined,
) {
  const valid = Boolean(patientId && consultationId && Array.isArray(data) &&
    data.every(item => item.patientId === patientId));
  const alerts = valid && data ? data.filter(item => item.consultationId === consultationId) : [];
  const critical = alerts.filter(item => item.severity === "CRITICAL");
  return {
    alerts,
    valid,
    blocked: critical.some(item => item.status === "OPEN"),
    requiresReason: critical.some(item => item.status === "OPEN" || item.status === "ACKNOWLEDGED"),
  };
}
