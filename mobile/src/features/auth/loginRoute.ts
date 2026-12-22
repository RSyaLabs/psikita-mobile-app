import { ROUTES } from "@/constants/routes";

export function patientIntent(value?: string) {
  return value === ROUTES.PATIENT.SELF_SCREENING || value === "consultation" ? value : undefined;
}

export function patientEntry(intent: string) {
  return intent === "consultation"
    ? { pathname: ROUTES.PATIENT.DASHBOARD, params: { startConsultation: "1" } }
    : intent === ROUTES.PATIENT.SELF_SCREENING ? ROUTES.PATIENT.SELF_SCREENING : ROUTES.PATIENT.DASHBOARD;
}

export function loginRoute(redirect?: string) {
  return patientIntent(redirect)
    ? { pathname: ROUTES.AUTH.LOGIN, params: { redirect } }
    : ROUTES.AUTH.LOGIN;
}
