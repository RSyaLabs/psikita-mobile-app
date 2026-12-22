import { EventEmitter } from "events";
import { chatSocketClient } from "@/services/chat-socket";
import { messages } from "@/api/consultation/messages";
import { deliveryLabel, messageRole } from "@/features/consultation/chatMessages";
import type { ConsultationResponseDto } from "@/types/api";

jest.mock("@/api/client", () => ({
  ApiError: jest.requireActual("@/api/response").ApiError,
  getAuthToken: async () => "fixture",
}));
jest.mock("@/services/socket-url", () => ({ resolveSocketTarget: () => ({}) }));
jest.mock("socket.io-client", () => ({ io: () => mockSocket }));

class Transport extends EventEmitter {
  connected = false;
  connect() { this.connected = true; this.emit("connect"); }
  disconnect() { this.connected = false; this.emit("disconnect"); }
}
let mockSocket: Transport;
const join = jest.fn();
const leave = jest.fn();
const send = jest.fn();
const wire = {
  roomId: "room", id: "server", clientMessageId: "attempt", senderId: "user",
  ciphertext: "Pesan", metadata: { senderRole: "PATIENT" },
  createdAt: "2026-01-01T01:00:00Z", updatedAt: "2026-01-01T01:00:00Z",
  deliveryStatus: "PENDING", readStatus: "UNREAD",
};
const submit = () => messages.sendMessage("room", {
  clientMessageId: wire.clientMessageId, content: "Pesan", senderRole: "PATIENT",
});
async function flush() { await jest.advanceTimersByTimeAsync(0); }
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockSocket = new Transport();
  join.mockImplementation(({ roomId }, ack) => ack({ roomId, status: "JOINED" }));
  leave.mockImplementation((_, ack) => ack());
  send.mockImplementation((_, ack) => ack(wire));
  mockSocket.on("join_room", join);
  mockSocket.on("leave_room", leave);
  mockSocket.on("send_message", send);
});
afterEach(() => {
  chatSocketClient.disconnect();
  jest.useRealTimers();
});
async function open() {
  const entered = chatSocketClient.joinRoom("room");
  await flush();
  mockSocket.connect();
  await entered;
}
it("joins once per connection and restores only subscribed rooms", async () => {
  const refresh = jest.fn();
  chatSocketClient.subscribeMessages(refresh);
  const initial = open();
  const second = chatSocketClient.joinRoom("room");
  await Promise.all([initial, second]);
  expect(join).toHaveBeenCalledTimes(1);
  await chatSocketClient.leaveRoom("room");
  expect(leave).not.toHaveBeenCalled();
  mockSocket.disconnect();
  mockSocket.connect();
  await flush();
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(join).toHaveBeenCalledTimes(2);
  await chatSocketClient.leaveRoom("room");
  expect(leave).toHaveBeenCalledTimes(1);
  mockSocket.disconnect();
  mockSocket.connect();
  await flush();
  expect(join).toHaveBeenCalledTimes(2);
  await expect(submit()).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});
it("uses delivery state and server participant identity before sender metadata", async () => {
  await open();
  const pending = await submit();
  expect(deliveryLabel(pending)).toBe("Menunggu pengiriman");
  expect(deliveryLabel({ ...pending, deliveryStatus: "DELIVERED" })).toBe("Terkirim");
  expect(deliveryLabel({ ...pending, readStatus: "READ" })).toBe("Dibaca");
  expect(deliveryLabel({ ...pending, deliveryStatus: "FAILED" })).toBe("Gagal terkirim");
  const session = { participants: [{ userId: "user", role: "PRACTITIONER" }] } as ConsultationResponseDto;
  expect(messageRole(pending, session)).toBe("PRACTITIONER");
  expect(messageRole({ ...pending, senderRole: "UNKNOWN" })).toBe("UNKNOWN");
});
it.each([{ roomId: "other" }, { clientMessageId: "old" }, { ciphertext: "other" }, { deliveryStatus: "FAILED" }])(
  "rejects a mismatched or failed acknowledgement %j", async change => {
    await open();
    send.mockImplementationOnce((_, ack) => ack({ ...wire, ...change }));
    await expect(submit()).rejects.toThrow();
  },
);
it("rejects a late acknowledgement after leaving during a join", async () => {
  let resolve!: (data: unknown) => void;
  join.mockImplementationOnce((_, ack) => { resolve = ack; });
  mockSocket.connected = true;
  const pending = chatSocketClient.joinRoom("room");
  await flush();
  await chatSocketClient.leaveRoom("room");
  resolve({ status: "JOINED", roomId: "room" });
  await expect(pending).rejects.toThrow();
  await expect(submit()).rejects.toThrow();
});
it("cleans up a disconnected send without waiting for the timeout", async () => {
  await open();
  send.mockImplementationOnce(() => {});
  const pending = submit();
  await flush();
  mockSocket.disconnect();
  await expect(pending).rejects.toThrow();
  expect(mockSocket.listenerCount("exception")).toBe(0);
  expect(jest.getTimerCount()).toBe(0);
});
