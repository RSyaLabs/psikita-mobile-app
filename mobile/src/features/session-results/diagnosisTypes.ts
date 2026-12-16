export type DiagnosisView =
  | "complete-result"
  | "clinical-decision"
  | "care-plan"
  | "follow-up";

export interface DiagnosisParams {
  owner?: string;
  routeConsultationId?: string;
  routeView?: DiagnosisView;
}
