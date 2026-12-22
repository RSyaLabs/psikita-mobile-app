import { isTerminalConsultationStatus } from "@/clinical/activeConsultation";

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

