import React from "react";
import { act, cleanup, renderHook } from "@testing-library/react-native";
import { focusManager, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useConsultationLifecycle } from "@/hooks/queries/consultationLifecycle";
import { queryKeys } from "@/hooks/useQueryKeys";

const mockJoin = jest.fn();
const mockLeave = jest.fn();
const mockHeartbeat = jest.fn();
jest.mock("@/api", () => ({
  consultationService: {
    join: (id: string) => mockJoin(id),
    leave: (id: string) => mockLeave(id),
    heartbeat: (id: string) => mockHeartbeat(id),
  },
}));

const session = { id: "session", roomId: "room", patientId: "patient", practitionerId: "doctor", status: "WAITING" };
const key = queryKeys.consultations.detail(session.id);
let client: QueryClient;
function wrapper({ children }: React.PropsWithChildren) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
function open(practitioner = false) {
  return renderHook(({ enabled, status }) => useConsultationLifecycle(session.id, status, enabled, practitioner), {
    wrapper, initialProps: { enabled: true, status: "WAITING" },
  });
}
async function tick(ms = 0) {
  await act(async () => { await jest.advanceTimersByTimeAsync(ms); });
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  focusManager.setFocused(true);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(key, session);
  mockJoin.mockResolvedValue(session);
  mockLeave.mockResolvedValue(session);
  mockHeartbeat.mockResolvedValue({ consultationId: session.id, status: "WAITING" });
});
afterEach(async () => {
  cleanup();
  await tick();
  client.clear();
  focusManager.setFocused(undefined);
  jest.useRealTimers();
});

it("shares one join and heartbeat and leaves only after the last view", async () => {
  const first = open();
  const second = open();
  await tick();
  expect(mockJoin).toHaveBeenCalledTimes(1);
  expect(second.result.current.pending).toBe(false);
  first.unmount();
  await tick(25000);
  expect(mockHeartbeat).toHaveBeenCalledTimes(1);
  expect(mockLeave).not.toHaveBeenCalled();
  second.unmount();
  await tick(50000);
  expect(mockLeave).toHaveBeenCalledTimes(1);
  expect(mockHeartbeat).toHaveBeenCalledTimes(1);
});

it("releases a late join without overwriting the cache after unmount", async () => {
  let finish!: (data: unknown) => void;
  mockJoin.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const room = open();
  await tick();
  room.unmount();
  finish({ ...session, status: "ACTIVE" });
  await tick();
  expect(client.getQueryData(key)).toEqual(session);
  expect(mockLeave).toHaveBeenCalledWith(session.id);
});

it("waits for leave before rejoining and does not join again on ACTIVE", async () => {
  let finish!: () => void;
  mockLeave.mockReturnValueOnce(new Promise<void>(resolve => { finish = resolve; }));
  const room = open();
  await tick();
  room.rerender({ enabled: false, status: "WAITING" });
  await tick();
  room.rerender({ enabled: true, status: "WAITING" });
  await tick();
  expect(mockJoin).toHaveBeenCalledTimes(1);
  finish();
  await tick();
  room.rerender({ enabled: true, status: "ACTIVE" });
  await tick();
  expect(mockJoin).toHaveBeenCalledTimes(2);
  expect(room.result.current.pending).toBe(false);
});

it.each(["FINISHED", "CANCELLED"])("never reopens or leaves a %s consultation", async status => {
  let finish!: (data: unknown) => void;
  mockJoin.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const room = open();
  await tick();
  client.setQueryData(key, { ...session, status });
  room.rerender({ enabled: true, status });
  finish(session);
  await tick(30000);
  expect(client.getQueryData(key)).toMatchObject({ status });
  expect(mockLeave).not.toHaveBeenCalled();
  expect(mockHeartbeat).not.toHaveBeenCalled();
});

it("isolates account changes even when a session id reappears", async () => {
  let finish!: (data: unknown) => void;
  mockJoin.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const room = open();
  await tick();
  room.unmount();
  client.clear();
  client.setQueryData(key, session);
  finish({ ...session, status: "ACTIVE" });
  await tick();
  expect(client.getQueryData(key)).toEqual(session);
  expect(mockLeave).not.toHaveBeenCalled();
});

it("offers retry after a failed join and prevents concurrent retries", async () => {
  mockJoin.mockRejectedValueOnce(new Error("offline"));
  const room = open();
  await tick();
  expect(room.result.current.failed).toBe(true);
  act(() => { room.result.current.retry(); room.result.current.retry(); });
  await tick();
  expect(mockJoin).toHaveBeenCalledTimes(2);
  expect(room.result.current.pending).toBe(false);
  expect(mockLeave).not.toHaveBeenCalled();
});

it("pauses in background and refreshes just the detail on a status change", async () => {
  const invalidate = jest.spyOn(client, "invalidateQueries");
  open();
  await tick();
  focusManager.setFocused(false);
  await tick(100000);
  expect(mockHeartbeat).not.toHaveBeenCalled();
  mockHeartbeat.mockResolvedValue({ consultationId: session.id, status: "ACTIVE" });
  focusManager.setFocused(true);
  await tick();
  expect(mockHeartbeat).toHaveBeenCalledTimes(1);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: key, exact: true });
  expect(client.getQueryData(key)).toEqual(session);
});

it.each(["patientId", "practitionerId", "roomId"])("rejects a join with a different %s", async field => {
  mockJoin.mockResolvedValueOnce({ ...session, [field]: "other" });
  const room = open();
  await tick(30000);
  expect(room.result.current.failed).toBe(true);
  expect(client.getQueryData(key)).toEqual(session);
  expect(mockHeartbeat).not.toHaveBeenCalled();
});

it("keeps a newer ACTIVE detail while the join request is pending", async () => {
  let finish!: (data: unknown) => void;
  mockJoin.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const room = open();
  await tick();
  client.setQueryData(key, { ...session, status: "ACTIVE" });
  finish(session);
  await tick();
  expect(room.result.current.pending).toBe(false);
  expect(client.getQueryData(key)).toMatchObject({ status: "ACTIVE" });
});

it("does not overlap slow heartbeats", async () => {
  let finish!: (data: unknown) => void;
  mockHeartbeat.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  open();
  await tick();
  await tick(75000);
  expect(mockHeartbeat).toHaveBeenCalledTimes(1);
  finish({ consultationId: session.id, status: "WAITING" });
  await tick(25000);
  expect(mockHeartbeat).toHaveBeenCalledTimes(2);
});

it("keeps the patient synced after activation until the practitioner finishes", async () => {
  const refresh = jest.spyOn(client, "invalidateQueries");
  const room = open();
  await tick();
  client.setQueryData(key, { ...session, status: "ACTIVE" });
  await tick(3000);
  expect(refresh).toHaveBeenCalledWith({ queryKey: key, exact: true });
  refresh.mockClear();
  client.setQueryData(key, { ...session, status: "FINISHED" });
  await tick(6000);
  expect(refresh).not.toHaveBeenCalled();
  room.unmount();
});

it("refreshes only the practitioner waiting room detail while focused and stops on activation", async () => {
  const refresh = jest.spyOn(client, "invalidateQueries");
  const room = open(true);
  await tick();
  focusManager.setFocused(false);
  await tick(4000);
  expect(refresh).not.toHaveBeenCalled();
  focusManager.setFocused(true);
  await tick(4000);
  expect(refresh).toHaveBeenCalledWith({ queryKey: key, exact: true });
  client.setQueryData(key, { ...session, status: "ACTIVE" });
  await tick(8000);
  room.unmount();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(mockJoin).toHaveBeenCalledTimes(1);
});

function openPractitionerRoom(detail: () => Promise<typeof session>) {
  return renderHook(() => {
    const query = useQuery({ queryKey: key, queryFn: detail, staleTime: Infinity });
    return useConsultationLifecycle(session.id, query.data?.status, true, true);
  }, { wrapper });
}

it("checks the current status before joining from a cached room", async () => {
  openPractitionerRoom(async () => ({ ...session, status: "CANCELLED" }));
  await tick(20);
  expect(mockJoin).not.toHaveBeenCalled();
  expect(mockLeave).not.toHaveBeenCalled();
});

it("does not send a heartbeat after the other participant finished the session", async () => {
  let status = "ACTIVE";
  mockJoin.mockResolvedValueOnce({ ...session, status });
  openPractitionerRoom(async () => ({ ...session, status }));
  await tick(20);
  expect(mockJoin).toHaveBeenCalledTimes(1);
  status = "FINISHED";
  await tick(25000);
  expect(mockHeartbeat).not.toHaveBeenCalled();
  expect(mockLeave).not.toHaveBeenCalled();
  expect(client.getQueryData(key)).toMatchObject({ status });
});

it("blocks a denied practitioner join, then checks again when retrying", async () => {
  let allowed = false;
  const room = openPractitionerRoom(async () => ({ ...session, hasSessionEntitlement: allowed }));
  await tick(20);
  expect(mockJoin).not.toHaveBeenCalled();
  expect(room.result.current.failed).toBe(true);
  allowed = true;
  act(() => room.result.current.retry());
  await tick(20);
  expect(mockJoin).toHaveBeenCalledTimes(1);
  expect(room.result.current.pending).toBe(false);
});

it("lets Core decide practitioner access when entitlement is not exposed", async () => {
  openPractitionerRoom(async () => session);
  await tick(20);
  expect(mockJoin).toHaveBeenCalledTimes(1);
});
