/**
 * SeraPhany Mobile — Socket.IO Realtime Chat Transport
 *
 * Connects to Core API MessagingGateway (`/messaging` namespace) using the
 * server's dynamic Socket.IO path (`/core/socket.io`) and Bearer JWT auth.
 */

import { callEvents, envelope, eventFor, type CallSignal } from "./callSignal";
import { io, type Socket } from "socket.io-client";
import { ApiError, getAuthToken } from "@/api/client";
import { requestChatAck } from "./chat-ack";
import { requireServerId } from "@/api/response";
import { resolveSocketTarget } from "@/services/socket-url";

interface SocketSendMessageInput {
  roomId: string;
  clientMessageId: string;
  ciphertext: string;
  metadata?: Record<string, unknown>;
}

class ChatSocketClient {
  private socket: Socket | null = null;
  private activeToken: string | null = null;
  private joinedRooms = new Set<string>();
  private desiredRooms = new Map<string, number>();
  private joining = new Map<string, Promise<void>>();
  private connecting?: Promise<Socket>;
  private generation = 0;
  private calls = new Set<(room: string, signal: CallSignal | null) => void>();

  subscribeCall(listener: (room: string, signal: CallSignal | null) => void) {
    this.calls.add(listener);
    return () => { this.calls.delete(listener); };
  }

  sendCall(roomId: string, signal: CallSignal) {
    if (!this.socket?.connected || !this.joinedRooms.has(roomId)) return false;
    this.socket.emit(eventFor(signal), { roomId, signal });
    return true;
  }

  private stopCalls() {
    for (const room of this.joinedRooms) this.calls.forEach(listener => listener(room, null));
  }

  private messageListeners = new Set<(message: unknown) => void>();

  private ensureConnected(): Promise<Socket> {
    if (this.connecting) return this.connecting;
    const pending = this.connect(this.generation).finally(() => {
      if (this.connecting === pending) this.connecting = undefined;
    });
    this.connecting = pending;
    return pending;
  }

  private async connect(generation: number): Promise<Socket> {
    const token = await getAuthToken();
    if (!token || generation !== this.generation) {
      throw new ApiError("Sesi login diperlukan untuk mengirim pesan.", 401, "UNAUTHORIZED");
    }

    if (this.socket && this.socket.connected && this.activeToken === token) {
      return this.socket;
    }

    if (this.socket && (this.activeToken !== token || !this.socket.connected)) {
      this.joining.clear();
      this.socket.disconnect();
      this.socket.removeAllListeners();
      this.socket = null;
      this.joinedRooms.clear();
    }

    const { namespaceUrl, path } = resolveSocketTarget("messaging");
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

    socket.on("message_received", (payload: unknown) => {
      this.messageListeners.forEach((listener) => listener(payload));
    });

    for (const event of callEvents) {
      socket.on(event, (raw: unknown) => {
        const result = envelope.safeParse(raw);
        if (this.socket !== socket || !result.success) return;
        const {roomId, signal} = result.data;
        if (eventFor(signal) !== event || !this.joinedRooms.has(roomId)) return;
        this.calls.forEach(listener => listener(roomId, signal));
      });
    }

    socket.on("disconnect", () => {
      this.stopCalls();
      this.joinedRooms.clear();
      this.joining.clear();
    });

    socket.on("connect", () => {
      for (const roomId of this.desiredRooms.keys()) {
        void this.enter(socket, roomId).catch(() => {
          // HTTP polling stays active if the room cannot be restored.
        });
      }
    });

    this.socket = socket;
    this.activeToken = token;

    if (socket.connected) {
      return socket;
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        socket.removeAllListeners();
        socket.disconnect();
        if (this.socket === socket) {
          this.socket = null;
        }
        reject(
          new ApiError(
            "Koneksi chat real-time timeout. Periksa jaringan Anda.",
            504,
            "SOCKET_CONNECT_TIMEOUT",
          ),
        );
      }, 10000);

      const onConnect = () => {
        cleanup();
        resolve();
      };

      const onError = (err: Error) => {
        cleanup();
        reject(
          new ApiError(
            err?.message || "Gagal menyambungkan layanan chat real-time.",
            503,
            "SOCKET_CONNECT_ERROR",
          ),
        );
      };

      const cleanup = () => {
        clearTimeout(timer);
        socket.off("connect", onConnect);
        socket.off("connect_error", onError);
      };

      socket.once("connect", onConnect);
      socket.once("connect_error", onError);
    });

    return socket;
  }

  async joinRoom(roomId: string): Promise<void> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    this.desiredRooms.set(normalizedRoomId, (this.desiredRooms.get(normalizedRoomId) ?? 0) + 1);
    const socket = await this.ensureConnected();
    return this.enter(socket, normalizedRoomId);
  }

  private async enter(socket: Socket, normalizedRoomId: string): Promise<void> {
    if (socket !== this.socket || !socket.connected || !this.desiredRooms.has(normalizedRoomId)) {
      throw new ApiError("Ruang percakapan tidak aktif.", 409, "ROOM_INACTIVE");
    }
    if (this.joinedRooms.has(normalizedRoomId)) return;
    const pending = this.joining.get(normalizedRoomId);
    if (pending) return pending;
    const request = requestChatAck(socket, "join_room", { roomId: normalizedRoomId }).then(ack => {
      if (!ack || typeof ack !== "object" || !("roomId" in ack) || ack.roomId !== normalizedRoomId ||
          !("status" in ack) || ack.status !== "JOINED" || socket !== this.socket ||
          !socket.connected || !this.desiredRooms.has(normalizedRoomId) ||
          this.joining.get(normalizedRoomId) !== request) {
        throw new ApiError("Ruang belum tersambung. Coba lagi.", 409, "JOIN_ROOM_FAILED");
      }
      this.joinedRooms.add(normalizedRoomId);
    });
    this.joining.set(normalizedRoomId, request);
    try {
      await request;
      this.messageListeners.forEach(listener => listener({ roomId: normalizedRoomId }));
    } finally {
      if (this.joining.get(normalizedRoomId) === request) this.joining.delete(normalizedRoomId);
    }
  }

  async leaveRoom(roomId: string): Promise<void> {
    const normalizedRoomId = roomId.trim();
    const users = this.desiredRooms.get(normalizedRoomId) ?? 0;
    if (!users) return;
    if (users > 1) {
      this.desiredRooms.set(normalizedRoomId, users - 1);
      return;
    }
    this.desiredRooms.delete(normalizedRoomId);
    this.joining.delete(normalizedRoomId);
    if (!normalizedRoomId || !this.socket?.connected) {
      this.joinedRooms.delete(normalizedRoomId);
      return;
    }

    this.joinedRooms.delete(normalizedRoomId);
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1500);
      this.socket?.emit("leave_room", { roomId: normalizedRoomId }, () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  async sendMessage(input: SocketSendMessageInput): Promise<unknown> {
    const normalizedRoomId = requireServerId(input.roomId, "roomId");
    const socket = await this.ensureConnected();

    await this.enter(socket, normalizedRoomId);
    if (socket !== this.socket || !socket.connected || !this.joinedRooms.has(normalizedRoomId)) {
      throw new ApiError("Ruang percakapan tidak aktif.", 409, "ROOM_INACTIVE");
    }

    const ack = await requestChatAck(socket, "send_message", {
      ...input, roomId: normalizedRoomId, metadata: input.metadata ?? {},
    });
    if (socket !== this.socket || !ack || typeof ack !== "object" || !("id" in ack)) {
      throw new ApiError("Pesan belum terkonfirmasi. Coba lagi.", 409, "CHAT_SEND_FAILED");
    }
    return ack;
  }

  subscribeMessages(listener: (message: unknown) => void): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  disconnect(): void {
    this.generation++;
    this.connecting = undefined;
    this.joining.clear();
    this.stopCalls();
    this.calls.clear();
    this.messageListeners.clear();
    this.joinedRooms.clear();
    this.desiredRooms.clear();
    if (this.socket) {
      this.socket.disconnect();
      this.socket.removeAllListeners();
      this.socket = null;
    }
    this.activeToken = null;
  }
}

export const chatSocketClient = new ChatSocketClient();
