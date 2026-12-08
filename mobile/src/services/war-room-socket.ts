/**
 * SeraPhany Mobile — Socket.IO Realtime War Room / Matching Transport
 *
 * Connects to Core API WarRoomGateway (`/war-room` namespace) with Bearer JWT auth
 * so patient allocation and practitioner broadcast offers update without polling delay.
 */

import { io, type Socket } from "socket.io-client";
import { getAuthToken } from "@/api/client";
import { resolveSocketTarget } from "@/services/socket-url";

export type WarRoomEventName =
  | "war_room_open_offers"
  | "matching_request_broadcasted"
  | "matching_entered_waiting_room"
  | "matching_request_claimed"
  | "matching_request_auto_allocated"
  | "matching_claim_result";

export interface WarRoomSocketEvent {
  type: WarRoomEventName;
  payload: unknown;
}

const WAR_ROOM_EVENTS: readonly WarRoomEventName[] = [
  "war_room_open_offers",
  "matching_request_broadcasted",
  "matching_entered_waiting_room",
  "matching_request_claimed",
  "matching_request_auto_allocated",
  "matching_claim_result",
];

class WarRoomSocketClient {
  private socket: Socket | null = null;
  private activeToken: string | null = null;
  private listeners = new Set<(event: WarRoomSocketEvent) => void>();
  private subscribers = 0;

  async ensureConnected(): Promise<Socket | null> {
    const token = await getAuthToken();
    if (!token) {
      return null;
    }

    if (this.socket && this.activeToken === token) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return this.socket;
    }

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    const { namespaceUrl, path } = resolveSocketTarget("war-room");
    const socket = io(namespaceUrl, {
      path,
      auth: (cb) => {
        void getAuthToken()
          .then((latest) => cb({ token: latest || token, warRoomVersion: "v2" }))
          .catch(() => cb({ token, warRoomVersion: "v2" }));
      },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      timeout: 10000,
    });

    for (const eventName of WAR_ROOM_EVENTS) {
      socket.on(eventName, (payload: unknown) => {
        this.listeners.forEach((listener) =>
          listener({ type: eventName, payload }),
        );
      });
    }

    this.socket = socket;
    this.activeToken = token;
    return socket;
  }

  subscribe(listener: (event: WarRoomSocketEvent) => void): () => void {
    this.listeners.add(listener);
    this.subscribers += 1;
    void this.ensureConnected().catch(() => {
      // Smart REST polling continues if WebSocket is unavailable.
    });

    return () => {
      this.listeners.delete(listener);
      this.subscribers = Math.max(0, this.subscribers - 1);
      if (this.subscribers === 0 && this.listeners.size === 0) {
        this.disconnect();
      }
    };
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.activeToken = null;
  }
}

export const warRoomSocketClient = new WarRoomSocketClient();
