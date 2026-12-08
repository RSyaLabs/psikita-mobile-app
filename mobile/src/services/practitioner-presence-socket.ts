/**
 * SeraPhany Mobile — Socket.IO Realtime Practitioner Presence Transport
 *
 * Connects verified, available practitioners to Core API `/practitioner-presence`
 * namespace so Redis presence leases stay active and live War Room offers
 * can be broadcasted to them.
 */

import { io, type Socket } from "socket.io-client";
import { getAuthToken } from "@/api/client";
import { resolveSocketTarget } from "@/services/socket-url";

class PractitionerPresenceSocketClient {
  private socket: Socket | null = null;
  private activeToken: string | null = null;

  async connect(): Promise<Socket | null> {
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

    this.disconnect();

    const { namespaceUrl, path } = resolveSocketTarget("practitioner-presence");
    const socket = io(namespaceUrl, {
      path,
      auth: (cb) => {
        void getAuthToken()
          .then((latest) => cb({ token: latest || token }))
          .catch(() => cb({ token }));
      },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      timeout: 10000,
    });

    this.socket = socket;
    this.activeToken = token;
    return socket;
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

export const practitionerPresenceSocketClient =
  new PractitionerPresenceSocketClient();
