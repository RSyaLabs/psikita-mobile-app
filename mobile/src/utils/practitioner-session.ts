import type { ConsultationResponseDto } from "@/types/api";
import type { DraftPrescriptionOption } from "./diagnosis-draft";

export interface SessionTimingSummary {
  statusLabel: string;
  elapsed: string;
  remaining: string;
}

export type LobbySessionFilter = "today" | "upcoming" | "completed";

export interface PractitionerLobbySessionItem {
  id: string;
  patientName: string;
  timeLabel: string;
  statusLabel: string;
  filter: LobbySessionFilter;
  actionType: "session" | "result";
}

/**
 * Formats a Date into local calendar `YYYY-MM-DD` (avoids UTC day-shift bugs in WIB/local time).
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isConsultationResultSubmitted(
  c?: Pick<
    ConsultationResponseDto,
    "status" | "resultStatus" | "note" | "patientFacingAdvice"
  > | null,
): boolean {
  if (!c || c.status !== "FINISHED") return false;
  const rs = c.resultStatus?.trim().toUpperCase();
  if (rs === "SUBMITTED" || rs === "RESULT_SUBMITTED") return true;
  if (rs === "PENDING_RESULT" || rs === "PENDING") return false;
  return Boolean(c.note || c.patientFacingAdvice);
}

export function isConsultationPendingResult(
  c?: Pick<
    ConsultationResponseDto,
    "status" | "resultStatus" | "note" | "patientFacingAdvice"
  > | null,
): boolean {
  if (!c || c.status !== "FINISHED") return false;
  return !isConsultationResultSubmitted(c);
}

/**
 * Formats elapsed or remaining seconds cleanly:
 * - `< 60m`: `MM:SS`
 * - `>= 60m`: `Xj Ym` (avoids unreadable `1308:17` minute totals)
 */
export function formatSessionDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}j ${minutes}m`;
  }
  return `${String(totalMinutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function computePractitionerSessionTiming(
  consultation:
    | Pick<
        ConsultationResponseDto,
        "status" | "durationMinutes" | "startedAt"
      >
    | undefined,
  nowMs: number,
): SessionTimingSummary {
  if (!consultation) {
    return { statusLabel: "Sesi konsultasi", elapsed: "-", remaining: "-" };
  }
  if (consultation.status === "FINISHED") {
    return { statusLabel: "Sesi selesai", elapsed: "Selesai", remaining: "00:00" };
  }
  if (consultation.status === "CANCELLED") {
    return { statusLabel: "Dibatalkan", elapsed: "-", remaining: "-" };
  }

  const durationMin = consultation.durationMinutes ?? 60;
  if (consultation.startedAt) {
    const startMs = new Date(consultation.startedAt).getTime();
    if (!Number.isNaN(startMs)) {
      const totalSec = durationMin * 60;
      const elapsedSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
      const remSec = Math.max(0, totalSec - elapsedSec);
      const elapsedLabel =
        elapsedSec > totalSec
          ? `${formatSessionDuration(elapsedSec)} (melewati ${durationMin} mnt)`
          : formatSessionDuration(elapsedSec);
      return {
        statusLabel:
          remSec > 0 ? `Sisa ${formatSessionDuration(remSec)}` : "Waktu habis",
        elapsed: elapsedLabel,
        remaining: formatSessionDuration(remSec),
      };
    }
  }

  return {
    statusLabel:
      consultation.status === "WAITING"
        ? "Menunggu mulai"
        : `${durationMin} menit`,
    elapsed: "-",
    remaining: `${durationMin}:00`,
  };
}

/**
 * Classifies practitioner consultations into Lobby tabs (`today`, `upcoming`, `completed`)
 * consistently with Dashboard counts: ACTIVE and due/current WAITING sessions appear under `today`.
 */
export function buildPractitionerLobbySessions(
  consultations: ConsultationResponseDto[],
  resolvePatientName: (patientId: string, fallback?: string) => string,
  now: Date = new Date(),
): PractitionerLobbySessionItem[] {
  const todayLocalKey = toLocalDateKey(now);

  return consultations.map((c) => {
    const rawDate = c.startedAt || c.createdAt;
    const d = rawDate ? new Date(rawDate) : null;
    const validDate = d && !Number.isNaN(d.getTime()) ? d : null;
    const timeLabel = validDate
      ? validDate.toLocaleString("id-ID", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Jadwal fleksibel";

    if (c.status === "ACTIVE") {
      return {
        id: c.id,
        patientName: resolvePatientName(c.patientId, c.patientName),
        timeLabel,
        statusLabel: "Aktif",
        filter: "today",
        actionType: "session",
      };
    }

    if (c.status === "WAITING") {
      const isFutureDay =
        Boolean(validDate) && toLocalDateKey(validDate!) > todayLocalKey;
      return {
        id: c.id,
        patientName: resolvePatientName(c.patientId, c.patientName),
        timeLabel,
        statusLabel: "Menunggu",
        filter: isFutureDay ? "upcoming" : "today",
        actionType: "session",
      };
    }

    const needsResult = isConsultationPendingResult(c);
    return {
      id: c.id,
      patientName: resolvePatientName(c.patientId, c.patientName),
      timeLabel,
      statusLabel:
        c.status === "CANCELLED"
          ? "Dibatalkan"
          : needsResult
            ? "Perlu isi hasil"
            : "Selesai",
      filter: needsResult ? "today" : "completed",
      actionType: needsResult ? "result" : "session",
    };
  });
}

export function formatConsultationDiagnosisLabel(
  record?: {
    code?: string | null;
    label?: string | null;
  } | null,
): string {
  if (!record) return "";
  const code = record.code?.trim() || "";
  const label = record.label?.trim() || "";
  if (code && label) {
    return label.startsWith(code) ? label : `${code} — ${label}`;
  }
  return label || code;
}

export function resolvePrescriptionOptionFromDiagnosis(
  record?: {
    needsPrescription?: boolean;
    needsReferral?: boolean;
  } | null,
): DraftPrescriptionOption {
  if (!record) return "none";
  if (record.needsPrescription) return "prescription";
  if (record.needsReferral) return "referral";
  return "none";
}

/**
 * Resolves quick presets ("7 hari ke depan", "14 hari ke depan", "30 hari ke depan")
 * or ISO/date strings into a valid targetReviewDate ISO timestamp.
 */
export function resolveTargetReviewDateIso(
  validUntil: string,
  nowMs: number = Date.now(),
): string {
  const trimmed = validUntil.trim();
  if (!trimmed) {
    return new Date(nowMs + 30 * 86400000).toISOString();
  }
  const daysMatch = trimmed.match(/^(\d+)\s*hari(?:\s+ke\s+depan)?$/i);
  if (daysMatch) {
    const days = Math.max(1, Number(daysMatch[1]));
    return new Date(nowMs + days * 86400000).toISOString();
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  return new Date(nowMs + 30 * 86400000).toISOString();
}
