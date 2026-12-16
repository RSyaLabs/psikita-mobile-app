import { z } from "zod";
import { ApiError, apiRequest } from "../client";
import {
  paginatedAdapter,
  requireServerId,
  withQueryParams,
  type PaginatedResult,
} from "../response";
import { chatSocketClient } from "@/services/chat-socket";
import { type MessageResponseDto } from "@/types/api";

const messageSchema = z.object({
  id: z.string().trim().min(1),
  roomId: z.string().trim().min(1),
  senderId: z.string().trim().min(1),
  clientMessageId: z.string().trim().min(1),
  ciphertext: z.string().min(1),
  senderRole: z.enum(["PATIENT", "PRACTITIONER", "SYSTEM"]).optional(),
  contentType: z.enum(["TEXT", "IMAGE", "DOCUMENT", "AUDIO"]).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  deliveryStatus: z.enum(["PENDING", "DELIVERED", "FAILED"]),
  readStatus: z.enum(["UNREAD", "READ"]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

function resolveMessageSenderRole(
  message: z.infer<typeof messageSchema>,
): MessageResponseDto["senderRole"] {
  if (message.senderRole) return message.senderRole;
  const metaRole = message.metadata?.senderRole;
  if (metaRole === "PATIENT" || metaRole === "PRACTITIONER" || metaRole === "SYSTEM") {
    return metaRole;
  }
  return "UNKNOWN";
}

function resolveMessageContentType(
  message: z.infer<typeof messageSchema>,
): MessageResponseDto["contentType"] {
  if (message.contentType) return message.contentType;
  const metaType = message.metadata?.contentType;
  if (
    metaType === "TEXT" ||
    metaType === "IMAGE" ||
    metaType === "DOCUMENT" ||
    metaType === "AUDIO"
  ) {
    return metaType;
  }
  return "UNKNOWN";
}

function messageAdapter(expectedRoomId: string) {
  return (value: unknown): MessageResponseDto => {
    const message = messageSchema.parse(value);
    if (message.roomId !== expectedRoomId) {
      throw new Error("Message room does not match the requested room");
    }
    return {
      id: message.id,
      roomId: message.roomId,
      senderId: message.senderId,
      clientMessageId: message.clientMessageId,
      deliveryStatus: message.deliveryStatus,
      readStatus: message.readStatus,
      senderRole: resolveMessageSenderRole(message),
      content: message.ciphertext,
      contentType: resolveMessageContentType(message),
      createdAt: message.createdAt,
    };
  };
}

export const messages = {
  async getRoomMessages(
    roomId: string,
    params?: {
      page?: number;
      limit?: number;
      before?: string;
      after?: string;
    },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<MessageResponseDto>> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    const path = withQueryParams(
      `/rooms/${encodeURIComponent(normalizedRoomId)}/messages`,
      {
        page: params?.page,
        limit: params?.limit,
        before: params?.before,
        after: params?.after,
      },
    );
    const pageResult = await apiRequest<PaginatedResult<MessageResponseDto>>(path, {
      adapter: paginatedAdapter(messageAdapter(normalizedRoomId)),
      signal,
    });
    return {
      ...pageResult,
      data: [...new Map(pageResult.data.map(item => [item.id, item])).values()].sort((a, b) => {
        const ta = Date.parse(a.createdAt);
        const tb = Date.parse(b.createdAt);
        if (Number.isFinite(ta) && Number.isFinite(tb)) return ta - tb;
        return a.createdAt.localeCompare(b.createdAt);
      }),
    };
  },

  async getIceServers(
    roomId: string,
    signal?: AbortSignal,
  ): Promise<{
    iceServers: Array<{
      urls: string | string[];
      username?: string;
      credential?: string;
    }>;
    iceCandidatePoolSize?: number;
  }> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    return apiRequest(
      `/rooms/${encodeURIComponent(normalizedRoomId)}/ice-servers`,
      {
        signal,
        adapter: (v) => v as any,
      },
    );
  },

  /**
   * Send a consultation message via the authorized Socket.IO `/messaging` gateway.
   */
  async sendMessage(
    roomId: string,
    dto: {
      content: string;
      contentType?: "TEXT" | "IMAGE" | "DOCUMENT" | "AUDIO";
      senderRole?: "PATIENT" | "PRACTITIONER";
      clientMessageId?: string;
    },
  ): Promise<MessageResponseDto> {
    const normalizedRoomId = requireServerId(roomId, "roomId");
    const trimmedContent = dto.content.trim();
    if (!trimmedContent) {
      throw new ApiError("Isi pesan tidak boleh kosong.", 400, "INVALID_MESSAGE");
    }

    const clientMessageId =
      dto.clientMessageId?.trim() ||
      `mob_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const raw = await chatSocketClient.sendMessage({
      roomId: normalizedRoomId,
      clientMessageId,
      ciphertext: trimmedContent,
      metadata: {
        contentType: dto.contentType ?? "TEXT",
        senderRole: dto.senderRole,
        clientGeneratedAt: new Date().toISOString(),
      },
    });

    const saved = messageAdapter(normalizedRoomId)(raw);
    if (saved.clientMessageId !== clientMessageId || saved.content !== trimmedContent ||
        saved.deliveryStatus === "FAILED") {
      throw new ApiError("Pengiriman belum terkonfirmasi. Periksa percakapan dan coba lagi.", 409, "CHAT_SEND_FAILED");
    }
    return saved;
  },
};
