import { ROUTES } from "@/constants/routes";

type Notice = {
  entityType?: string | null;
  entityId?: string | null;
  data?: { action?: string | null; consultationId?: string | null } | null;
};

function validId(value?: string | null) {
  return value && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : undefined;
}

// Only navigate through the patient's authorized list. Payment and conversation
// identifiers are not consultation identifiers, even if they look like UUIDs.
export function patientDestination(notice: Notice) {
  const action = notice.data?.action;
  const id = notice.entityType === "CONSULTATION"
    ? validId(notice.entityId)
    : validId(notice.data?.consultationId);
  if (action === "OPEN_CONSULTATION" && notice.entityType === "MATCHING_REQUEST") {
    return { label: "Buka Beranda", href: ROUTES.PATIENT.DASHBOARD };
  }
  if (!action || !["OPEN_CHAT", "OPEN_PAYMENT", "OPEN_ASSESSMENT", "OPEN_CONSULTATION"].includes(action)) {
    return undefined;
  }
  if (id) {
    return {
      label: "Lihat detail sesi",
      href: { pathname: ROUTES.PATIENT.HISTORY, params: { step: "detail", consultationId: id } },
    };
  }
  return { label: "Buka daftar sesi", href: ROUTES.PATIENT.HISTORY };
}
