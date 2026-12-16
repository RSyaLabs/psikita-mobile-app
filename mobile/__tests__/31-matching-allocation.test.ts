import { resolvePatientAllocation } from "../src/features/matching/resolvePatientAllocation";
import { canStartAfterCompletedSession, allocatedSession, hasEndedAllocation } from "../src/utils/matching-allocation";
import type { ConsultationResponseDto, MatchingResponseDto } from "../src/types/api";

const ticket = { id: "new", patientId: "p1", assignedPractitionerId: "doc", createdAt: "2026-12-14T08:00:00Z" } as MatchingResponseDto;
const session = { id: "current", patientId: "p1", practitionerId: "doc", status: "WAITING", createdAt: "2026-12-14T08:00:01Z" } as ConsultationResponseDto;
const old = { ...session, id: "old", createdAt: "2026-12-08T08:00:00Z" };

it("never infers a session from timestamps without patient identity", () => {
  expect(allocatedSession([{ ...session, patientId: "" }], ticket.id, { ...ticket, patientId: "" })).toBeUndefined();
});

it("rejects a stale live record if the claim already ended", () => {
  const activeConsultation = { consultationId: session.id, patientId: "p1", practitionerId: "doc", roomId: "room", status: "FINISHED" as const };
  expect(allocatedSession([session], ticket.id, { ...ticket, activeConsultation })).toBeUndefined();
});

it("does not open a closed ticket even if its session is still waiting", () => {
  const exact = { ...session, warRoomMatchingRequestId: ticket.id };
  for (const status of ["CANCELLED", "EXPIRED", "TIMEOUT", " cancelled "]) {
    expect(allocatedSession([exact], ticket.id, { ...ticket, status })).toBeUndefined();
  }
});

it("never recycles an older consultation for a new claim", () => {
  expect(allocatedSession([old], ticket.id, ticket)).toBeUndefined();
  expect(allocatedSession([old, session], ticket.id, ticket)).toBe(session);
  expect(allocatedSession([session, { ...session, id: "other" }], ticket.id, ticket)).toBeUndefined();
});
it("prefers the matching ticket and excludes finished sessions", () => {
  const exact = { ...session, warRoomMatchingRequestId: ticket.id };
  expect(allocatedSession([old, exact], ticket.id)).toBe(exact);
  expect(allocatedSession([{ ...exact, status: "FINISHED" }], ticket.id, ticket)).toBeUndefined();
});

it("does not select a different patient or guess a missing ticket", () => {
  const claim = { ...ticket, patientId: "p1" };
  const other = { ...session, patientId: "p2" };
  expect(allocatedSession([other], claim.id, claim)).toBeUndefined();
  expect(allocatedSession([other])).toBeUndefined();
  expect(allocatedSession([{ ...other, patientId: "p1" }], claim.id, claim)?.id).toBe(session.id);
});

it.each(["CANCELLED", "FINISHED"] as const)("retires a matched ticket only for the linked %s session", status => {
  const ended = { ...session, status, warRoomMatchingRequestId: ticket.id };
  expect(hasEndedAllocation([ended], ticket.id, ticket)).toBe(true);
  expect(hasEndedAllocation([{ ...ended, patientId: "" }], ticket.id, ticket)).toBe(true);
  expect(hasEndedAllocation([{ ...ended, practitionerId: "other" }], ticket.id, ticket)).toBe(false);
  expect(hasEndedAllocation([{ ...ended, warRoomMatchingRequestId: undefined }], ticket.id, ticket)).toBe(false);
  expect(hasEndedAllocation([{ ...ended, patientId: "other" }], ticket.id, ticket)).toBe(false);
  expect(hasEndedAllocation([ended, { ...ended, id: "other", status: "ACTIVE" }], ticket.id, ticket)).toBe(false);
  expect(hasEndedAllocation([ended], ticket.id, { ...ticket, consultationId: "other" })).toBe(false);
  expect(hasEndedAllocation([session], ticket.id, { ...ticket, consultationId: session.id })).toBe(false);
});

it("keeps the earlier ticket accessible without blocking a fresh consultation after completion", () => {
  const claimed = { ...ticket, status: "CLAIMED" };
  const done = { ...session, status: "FINISHED" as const, patientId: "" };
  const allowed = (rows: ConsultationResponseDto[]) =>
    canStartAfterCompletedSession(rows, claimed, ticket.id);
  expect(allowed([done])).toBe(true);
  expect(allowed([done, session])).toBe(false);
  expect(allowed([done, { ...old, status: "ACTIVE" }])).toBe(false);
  expect(allowed([{ ...done, patientId: "other" }])).toBe(false);
  expect(allowed([{ ...done, createdAt: old.createdAt }])).toBe(false);
  expect(allowed([{ ...done, warRoomMatchingRequestId: "another" }])).toBe(false);
  expect(allowed([{ ...done, practitionerId: "other" }])).toBe(false);
  expect(canStartAfterCompletedSession([done], claimed, "other")).toBe(false);
});

describe("patient allocation with incomplete summaries", () => {
  const summary = { ...session, patientId: "" };
  const resolve = (items: ConsultationResponseDto[], read: jest.Mock, signal = new AbortController().signal) =>
    resolvePatientAllocation(items, ticket.id, ticket, signal, read);

  it("verifies only the unique new session via detail", async () => {
    const read = jest.fn().mockResolvedValue(session);
    expect(await resolve([old, summary], read)).toBe(session);
    expect(read).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledWith(session.id, expect.anything());
  });

  it("does not guess among competing summaries or fetch older sessions", async () => {
    const read = jest.fn();
    expect(await resolve([summary, { ...session, id: "other" }], read)).toBeUndefined();
    expect(await resolve([old], read)).toBeUndefined();
    expect(await resolve([session], read)).toBe(session);
    expect(read).not.toHaveBeenCalled();
  });

  it("ignores conflicting details and cancelled requests", async () => {
    for (const change of [{ patientId: "other" }, { practitionerId: "other" }, { id: "other" },
      { warRoomMatchingRequestId: "other" }, { status: "FINISHED" }, { createdAt: old.createdAt }]) {
      expect(await resolve([summary], jest.fn().mockResolvedValue({ ...session, ...change }))).toBeUndefined();
    }
    const request = new AbortController();
    const read = jest.fn(() => { request.abort(); return Promise.resolve(session); });
    expect(await resolve([summary], read, request.signal)).toBeUndefined();
  });
});
