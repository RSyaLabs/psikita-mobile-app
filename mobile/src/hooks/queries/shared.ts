/**
 * Types and helpers shared by the domain query modules.
 *
 * Extracted verbatim from the former single-file useApiQueries.ts. Only the
 * export keyword was added so each domain module can import them.
 */
import type { PageParams } from "../useQueryKeys";
import { isTerminalConsultationStatus } from "@/clinical/activeConsultation"; 

export type PrescriptionListParams = PageParams & {
  patientId?: string;
  practitionerId?: string;
  consultationId?: string;
};

export function callWithSignal<TResult>(
  service: (...args: any[]) => Promise<TResult>,
  signal: AbortSignal,
  ...args: any[]
): Promise<TResult> {
  return service(...args, signal);
}

/**
 * Helper to calculate polling interval with random jitter (+/- 15%)
 * Mencegah ribuan client menembak server pada milidetik yang sama persis (Thundering Herd)
 */
export function getJitteredInterval(baseMs: number): number {
  const variance = baseMs * 0.15;
  const offset = (Math.random() * 2 - 1) * variance;
  return Math.round(baseMs + offset);
}

export function shouldPollRoom(roomId: string, consultationStatus?: string): boolean {
  const normalizedRoomId = roomId.trim().toLowerCase();
  const normalizedStatus = consultationStatus?.trim().toUpperCase();
  return (
    Boolean(roomId.trim()) &&
    !["fixed", "unavailable"].includes(normalizedRoomId) &&
    !["FIXED", "UNAVAILABLE"].includes(normalizedStatus ?? "") &&
    !isTerminalConsultationStatus(normalizedStatus)
  );
}

