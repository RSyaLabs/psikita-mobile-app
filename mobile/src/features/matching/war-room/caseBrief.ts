import type { ClinicalRequirements, MatchingOfferBriefDto } from "@/types/consultations";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function urgencyLabel(value: string | undefined) {
  switch (value?.toUpperCase()) {
    case "CRITICAL": return "Kritis";
    case "PRIORITY": return "Prioritas";
    case "ROUTINE": return "Rutin";
    case "SEVERE": return "Mendesak";
    case "MODERATE": return "Sedang";
    case "MILD": return "Ringan";
    default: return "Urgensi belum tersedia";
  }
}

export function caseBrief(brief?: MatchingOfferBriefDto, previous?: {
  urgency: string;
  chiefComplaint?: string;
  summary?: string;
}) {
  const acuity = text(brief?.acuity);
  const chiefComplaint = text(brief?.chiefComplaint) ?? previous?.chiefComplaint;
  const summary = text(brief?.summaryText) ?? previous?.summary;
  return {
    urgency: acuity ? urgencyLabel(acuity) : previous?.urgency ?? urgencyLabel(undefined),
    chiefComplaint,
    summary: summary === chiefComplaint ? undefined : summary,
  };
}

export function offerTimeLeft(deadline: string | null | undefined, now: number) {
  const end = deadline ? Date.parse(deadline) : NaN;
  if (!Number.isFinite(end)) return "—";
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  return [Math.floor(seconds / 60), seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
}

export const competencyLabels: Record<string, string> = {
  CLINICAL: "Klinis", PIO: "Industri dan organisasi", EDUCATIONAL: "Pendidikan",
  CHILD_ADOLESCENT: "Anak dan remaja", FAMILY_MARRIAGE: "Keluarga dan pernikahan",
  ADDICTION: "Adiksi", TRAUMA: "Trauma", COMMUNITY: "Komunitas", GENERAL: "Umum",
  ANXIETY: "Kecemasan", DEPRESSION: "Depresi", BIPOLAR: "Bipolar", BURNOUT: "Burnout",
  GRIEF: "Kedukaan", RELATIONSHIP_CONFLICT: "Konflik relasi", EATING_DISORDER: "Gangguan makan",
  PSYCHODYNAMIC: "Psikodinamik", HUMANISTIC: "Humanistik", SYSTEMIC: "Sistemik",
  MINDFULNESS: "Mindfulness", OTHER: "Lainnya",
};

export function competencySummary(requirements: ClinicalRequirements) {
  const list = (values?: string[]) =>
    values?.map(code => competencyLabels[code] ?? code.replace(/_/g, " ")).join(", ");
  return [
    requirements.practitionerType === "PSYCHIATRIST" ? "Psikiater" : "Psikolog",
    list(requirements.practitionerDomains),
    list(requirements.conditionsTreated),
    list(requirements.approaches),
    requirements.requiresCrisisCapability && "Penanganan krisis",
  ].filter(Boolean).join(" · ");
}
