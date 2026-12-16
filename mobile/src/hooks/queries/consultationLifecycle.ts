import { useEffect, useState } from "react";
import { focusManager, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { consultationService } from "@/api";
import type { ConsultationResponseDto } from "@/types/api";
import { queryKeys } from "../useQueryKeys";

type Presence = "pending" | "joined" | "failed";
type Listener = (state: Presence) => void;

const isLive = (status?: string) => status === "WAITING" || status === "ACTIVE";

// Scope presence to the query instance so a cleared account cannot inherit a pending join.
const rooms = new WeakMap<object, ReturnType<typeof createRoom>>();

function createRoom(client: QueryClient, id: string, owner: object, practitioner: boolean) {
  const key = queryKeys.consultations.detail(id);
  const listeners = new Set<Listener>();
  let state: Presence = "pending";
  let revision = 0;
  let heartbeatPending = false;
  let interval: ReturnType<typeof setInterval> | undefined;
  let statusTimer: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | undefined;
  let operation: Promise<void> = Promise.resolve();

  function current() {
    if (client.getQueryCache().find({ queryKey: key, exact: true }) !== owner) return;
    const data = client.getQueryData<ConsultationResponseDto>(key);
    return data?.id === id ? data : undefined;
  }

  function publish(next: Presence) {
    state = next;
    listeners.forEach(listener => listener(next));
  }

  function refresh() {
    if (current()) void client.invalidateQueries({ queryKey: key, exact: true });
  }

  // The detail query may stay fresh for ten minutes. Revalidate the observed
  // room before presence writes so a remote finish wins over a stale ACTIVE.
  async function verifyLiveRoom() {
    await client.refetchQueries(
      { queryKey: key, exact: true, type: "active" },
      { cancelRefetch: false, throwOnError: true },
    );
    const detail = current();
    if (!listeners.size || !detail || !isLive(detail.status)) return;
    if (client.getQueryState(key)?.fetchStatus === "paused") throw new Error("Offline");
    return detail;
  }

  async function heartbeat() {
    if (heartbeatPending || !listeners.size || !focusManager.isFocused() ||
        state !== "joined" || !isLive(current()?.status)) return;
    heartbeatPending = true;
    try {
      if (!(await verifyLiveRoom()) || !focusManager.isFocused() || state !== "joined") return;
      const response = await consultationService.heartbeat(id);
      if (listeners.size && response.consultationId === id && response.status !== current()?.status) {
        refresh();
      }
    } catch {
      if (listeners.size) refresh();
    } finally {
      heartbeatPending = false;
    }
  }

  async function join() {
    if (!listeners.size || state === "joined" || !isLive(current()?.status)) return;
    publish("pending");
    try {
      const detail = await verifyLiveRoom();
      if (!detail) return;
      // Some Core versions omit entitlement. Only explicit denial is final
      // here; otherwise the join endpoint remains authoritative.
      if (practitioner && detail.status === "WAITING" && detail.hasSessionEntitlement === false) {
        publish("failed");
        return;
      }
      const updated = await consultationService.join(id);
      const latest = current();
      if (!latest || !isLive(latest.status)) return;
      if (updated.id !== id || !isLive(updated.status) ||
          updated.roomId !== latest.roomId || updated.patientId !== latest.patientId ||
          updated.practitionerId !== latest.practitionerId) {
        refresh();
        publish("failed");
        return;
      }
      // A late WAITING response must not undo a newer ACTIVE detail.
      if (listeners.size && !(latest.status === "ACTIVE" && updated.status === "WAITING")) {
        client.setQueryData(key, updated);
      }
      publish("joined");
      if (!listeners.size) return;
      interval = setInterval(heartbeat, 25000);
      if (!practitioner || current()?.status === "WAITING") {
        statusTimer = setInterval(() => {
          const status = current()?.status;
          if (!listeners.size || !isLive(status) || (practitioner && status !== "WAITING")) {
            clearInterval(statusTimer);
            return;
          }
          if (focusManager.isFocused() && !client.isFetching({ queryKey: key, exact: true })) refresh();
        }, practitioner ? 4000 : 3000);
      }
      unsubscribe = focusManager.subscribe(focused => {
        if (focused) void heartbeat();
      });
    } catch {
      publish("failed");
      refresh();
    }
  }

  async function leave(expectedRevision: number) {
    if (listeners.size || expectedRevision !== revision) return;
    clearInterval(interval);
    clearInterval(statusTimer);
    unsubscribe?.();
    unsubscribe = undefined;
    const joined = state === "joined";
    state = "pending";
    try {
      if (joined && isLive(current()?.status)) await consultationService.leave(id);
    } catch {
      refresh();
    } finally {
      if (!listeners.size && expectedRevision === revision) rooms.delete(owner);
    }
  }

  return (listener: Listener) => {
    revision++;
    listeners.add(listener);
    listener(state);
    if (state === "failed" || (listeners.size === 1 && state === "pending")) operation = operation.then(join);
    return () => {
      listeners.delete(listener);
      const released = ++revision;
      if (!listeners.size) operation = operation.then(() => leave(released));
    };
  };
}

export function useConsultationLifecycle(consultationId?: string, status?: string, enabled = true, practitioner = false) {
  const client = useQueryClient();
  const id = consultationId?.trim() || "";
  const active = enabled && !!id && isLive(status);
  const [attempt, setAttempt] = useState(0);
  const [presence, setPresence] = useState({ id: "", state: "pending" as Presence });
  useEffect(() => {
    if (!active) {
      setPresence({ id: "", state: "pending" });
      return;
    }
    const owner = client.getQueryCache().find({ queryKey: queryKeys.consultations.detail(id), exact: true });
    if (!owner) {
      setPresence({ id, state: "failed" });
      return;
    }
    const subscribe = rooms.get(owner) ?? createRoom(client, id, owner, practitioner);
    rooms.set(owner, subscribe);
    return subscribe(state => setPresence({ id, state }));
  }, [active, id, client, attempt, practitioner]);

  return {
    pending: active && (presence.id !== id || presence.state !== "joined"),
    failed: active && presence.id === id && presence.state === "failed",
    retry: () => setAttempt(n => n + 1),
  };
}
