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
  actionType: "session" | "result" | "summary";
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

type SessionResult = Pick<ConsultationResponseDto, "status" | "resultStatus">;

export function isConsultationResultSubmitted(c?: SessionResult | null): boolean {
  return c?.status === "FINISHED" && c.resultStatus === "RESULT_SUBMITTED";
}

export function isConsultationPendingResult(c?: SessionResult | null): boolean {
  return c?.status === "FINISHED" && c.resultStatus === "PENDING_RESULT";
}

export function canEditSessionResult(c?: SessionResult | null): boolean {
  return c?.status === "ACTIVE" || isConsultationPendingResult(c);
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

  const durationMin = consultation.durationMinutes;
  if (!durationMin || !Number.isFinite(durationMin) || durationMin < 0) {
    return {
      statusLabel: consultation.status === "WAITING" ? "Menunggu mulai" : "Durasi belum tersedia",
      elapsed: "-",
      remaining: "-",
    };
  }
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
    remaining: formatSessionDuration(durationMin * 60),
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
            : isConsultationResultSubmitted(c) ? "Selesai" : "Periksa status hasil",
      filter: needsResult ? "today" : "completed",
      actionType: needsResult ? "result"
        : c.status === "FINISHED" && isConsultationResultSubmitted(c) ? "summary" : "session",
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
): string | undefined {
  const value = validUntil.trim();
  const relative = value.match(/^(\d+)\s*hari(?:\s+ke\s+depan)?$/i);
  if (relative) {
    const days = Number(relative[1]);
    const due = new Date(nowMs + days * 86400000);
    return days > 0 && Number.isFinite(due.getTime()) ? due.toISOString() : undefined;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const due = new Date(value);
  if (!Number.isFinite(due.getTime()) || due.getTime() <= nowMs) return undefined;
  return due.toISOString().startsWith(value) ? due.toISOString() : undefined;
}
