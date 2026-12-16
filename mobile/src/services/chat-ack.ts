import type { Socket } from "socket.io-client";
import { ApiError } from "@/api/client";

export function requestChatAck(
  socket: Socket,
  event: "join_room" | "send_message",
  payload: object,
): Promise<unknown> {
  const joining = event === "join_room";
  return new Promise((resolve, reject) => {
    let settled = false;
    function cleanup() {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      socket.off("exception", denied);
      socket.off("disconnect", disconnected);
      return true;
    }
    function denied() {
      if (cleanup()) reject(new ApiError(
        joining ? "Belum bisa masuk ke ruang konsultasi." : "Pesan belum dapat dikirim.",
        403, joining ? "JOIN_ROOM_FAILED" : "CHAT_SEND_FAILED",
      ));
    }
    function disconnected() {
      if (cleanup()) reject(new ApiError("Koneksi terputus. Coba lagi.", 503, "CHAT_DISCONNECTED"));
    }
    const timer = setTimeout(() => {
      if (cleanup()) reject(new ApiError(
        joining ? "Ruang belum tersambung. Coba lagi." : "Pesan belum terkonfirmasi. Periksa percakapan dan coba lagi.",
        504, joining ? "JOIN_ROOM_TIMEOUT" : "SEND_MESSAGE_TIMEOUT",
      ));
    }, joining ? 8000 : 10000);
    socket.once("exception", denied);
    socket.once("disconnect", disconnected);
    socket.emit(event, payload, (ack: unknown) => {
      if (cleanup()) resolve(ack);
    });
  });
}
