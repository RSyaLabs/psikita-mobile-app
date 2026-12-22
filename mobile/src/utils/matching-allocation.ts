import type { ConsultationResponseDto, MatchingResponseDto } from "@/types/api";

export function ticketStatus(status: unknown) {
  const raw = status && typeof status === "object" && "value" in status ? status.value : status;
  return typeof raw === "string" ? raw.trim().toUpperCase() : "";
}

export function isClosedTicket(status: unknown) {
  return ["CLOSED", "CANCELLED", "EXPIRED", "TIMEOUT", "FAILED", "COMPLETED"].includes(ticketStatus(status));
}

// The latest ticket can still be CLAIMED after its consultation has ended.
export function hasEndedAllocation(
  sessions: readonly ConsultationResponseDto[] | undefined,
  ticketId?: string,
  ticket?: MatchingResponseDto,
): boolean {
  if (!ticketId || !sessions || (ticket && ticket.id !== ticketId)) return false;
  const id = ticket?.consultationId || ticket?.activeConsultation?.consultationId;
  const linked = sessions.filter(session =>
    session.warRoomMatchingRequestId === ticketId ||
    (id && session.id === id && !session.warRoomMatchingRequestId),
  );
  if (linked.length !== 1) return false;
  const session = linked[0];
  if (id && session.id !== id) return false;
  // /patient/me/consultations can omit the owner. The exact ticket or consultation ID is mandatory above.
  if (ticket?.patientId && session.patientId && session.patientId !== ticket.patientId) return false;
  const practitioner = ticket?.assignedPractitionerId || ticket?.practitionerId;
  if (practitioner && session.practitionerId !== practitioner) return false;
  return session.status === "FINISHED" || session.status === "CANCELLED";
}

export function isCurrentClaim(ticket: MatchingResponseDto, ticketId: string) {
  if (!ticketId || ticket.id !== ticketId || isClosedTicket(ticket.status)) return false;
  const context = ticket.activeConsultation;
  const practitioner = ticket.assignedPractitionerId || ticket.practitionerId;
  return !context || (
    (context.status === "WAITING" || context.status === "ACTIVE") &&
    (!ticket.consultationId || context.consultationId === ticket.consultationId) &&
    context.patientId === ticket.patientId &&
    (!practitioner || context.practitionerId === practitioner)
  );
}

export function allocatedSession(
  sessions: ConsultationResponseDto[] = [],
  ticketId?: string,
  ticket?: MatchingResponseDto,
) {
  if (!ticketId || (ticket && !isCurrentClaim(ticket, ticketId))) return undefined;
  const consultationId = ticket?.consultationId || ticket?.activeConsultation?.consultationId;
  const practitioner = ticket?.assignedPractitionerId || ticket?.practitionerId || ticket?.activeConsultation?.practitionerId;
  const live = sessions.filter(s =>
    (s.status === "WAITING" || s.status === "ACTIVE") &&
    (!ticket?.patientId || !s.patientId || s.patientId === ticket.patientId) &&
    (!practitioner || s.practitionerId === practitioner) &&
    (!consultationId || s.id === consultationId) &&
    (!s.warRoomMatchingRequestId || s.warRoomMatchingRequestId === ticketId)
  );
  const exact = live.filter(s => s.warRoomMatchingRequestId === ticketId);
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  if (!ticket || ticket.id !== ticketId) return undefined;
  if (consultationId) return live.length === 1 ? live[0] : undefined;
  // Earlier staging responses omit ticket IDs. Never reuse an older session.
  const candidates = live.filter(s =>
    !s.warRoomMatchingRequestId && Boolean(practitioner) &&
    Boolean(ticket.patientId) && s.patientId === ticket.patientId &&
    s.practitionerId === (ticket.assignedPractitionerId || ticket.practitionerId) &&
    Date.parse(s.createdAt ?? "") >= Date.parse(ticket.createdAt),
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

// Older patient summaries omit the ticket link. Keep the old ticket accessible,
// but allow a separate consultation after a subsequent completed session.
export function canStartAfterCompletedSession(
  sessions: readonly ConsultationResponseDto[] | undefined,
  ticket: MatchingResponseDto | undefined,
  ticketId: string | undefined,
): boolean {
  if (!ticket || !ticketId || ticket.id !== ticketId || !sessions ||
      ticket.consultationId || ticket.activeConsultation ||
      !["MATCHED", "ALLOCATED", "CLAIMED", "AUTO_ALLOCATED"].includes(ticketStatus(ticket.status))) return false;
  const practitionerId = ticket.assignedPractitionerId || ticket.practitionerId;
  if (!practitionerId || !ticket.patientId) return false;
  const start = Date.parse(ticket.createdAt);
  if (!Number.isFinite(start)) return false;
  const matchingOwner = (s: ConsultationResponseDto) =>
    !s.patientId || s.patientId === ticket.patientId;
  if (sessions.some(s => s.status === "ACTIVE" || s.warRoomMatchingRequestId === ticketId ||
      (s.status === "WAITING" && !(Date.parse(s.createdAt ?? "") < start)))) return false;
  return sessions.some(s => s.status === "FINISHED" && !s.warRoomMatchingRequestId &&
    s.practitionerId === practitionerId && matchingOwner(s) && Date.parse(s.createdAt ?? "") >= start);
}
