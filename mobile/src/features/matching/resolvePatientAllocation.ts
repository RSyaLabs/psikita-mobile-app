import type { ConsultationResponseDto, MatchingResponseDto } from "@/types/api";
import { allocatedSession, isCurrentClaim } from "@/utils/matching-allocation";

// Staging 4.2.1 may omit both the patient and ticket IDs on list items.
// A summary can identify a detail to read, but cannot prove ownership.
export async function resolvePatientAllocation(
  sessions: ConsultationResponseDto[] = [],
  ticketId: string | undefined,
  ticket: MatchingResponseDto | undefined,
  signal: AbortSignal,
  read: (id: string, signal: AbortSignal) => Promise<ConsultationResponseDto>,
) {
  if (signal.aborted || !ticketId || !ticket?.patientId || !isCurrentClaim(ticket, ticketId)) return;
  if (ticket.consultationId || ticket.activeConsultation ||
      sessions.some(s => s.warRoomMatchingRequestId === ticketId)) {
    return allocatedSession(sessions, ticketId, ticket);
  }
  const doctor = ticket.assignedPractitionerId || ticket.practitionerId;
  if (!doctor) return;
  const candidates = sessions.filter(s =>
    !s.warRoomMatchingRequestId && s.practitionerId === doctor &&
    (!s.patientId || s.patientId === ticket.patientId) &&
    (s.status === "WAITING" || s.status === "ACTIVE") &&
    Date.parse(s.createdAt ?? "") >= Date.parse(ticket.createdAt),
  );
  const [candidate] = candidates;
  if (candidates.length !== 1 || !candidate?.id) return;
  const session = candidate.patientId ? candidate : await read(candidate.id, signal);
  if (signal.aborted || session.id !== candidate.id || session.patientId !== ticket.patientId ||
      session.practitionerId !== doctor ||
      !(Date.parse(session.createdAt ?? "") >= Date.parse(ticket.createdAt))) return;
  return allocatedSession([session], ticketId, ticket);
}
