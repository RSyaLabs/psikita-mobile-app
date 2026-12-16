import React from "react";
import { act, renderHook } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSendRoomMessage } from "@/hooks/queries/chat";

const mockSend = jest.fn();
jest.mock("@/api", () => ({
  consultationService: { sendMessage: (...args: unknown[]) => mockSend(...args) },
}));

const input = { roomId: "room", dto: { content: "Pesan" } };
function open() {
  const client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  const wrapper = ({ children }: React.PropsWithChildren) =>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(useSendRoomMessage, { wrapper }).result;
}
beforeEach(() => {
  mockSend.mockReset().mockResolvedValue({ id: "saved" });
});
const flushNotifications = () => new Promise(resolve => setTimeout(resolve, 0));

it("uses one id through a timeout, then a new id for the next identical message", async () => {
  const result = open();
  mockSend.mockRejectedValueOnce(new Error("timeout"));
  await act(async () => {
    await expect(result.current.mutateAsync(input)).rejects.toThrow("timeout");
    await result.current.mutateAsync(input);
    await result.current.mutateAsync(input);
    await flushNotifications();
  });
  const ids = mockSend.mock.calls.map(([, dto]) => dto.clientMessageId);
  expect(ids[0]).toBeTruthy();
  expect(ids[0]).toBe(ids[1]);
  expect(ids[2]).not.toBe(ids[1]);
});
it("deduplicates simultaneous attempts", async () => {
  const result = open();
  await act(async () => {
    await Promise.all([result.current.mutateAsync(input), result.current.mutateAsync(input)]);
    await flushNotifications();
  });
  expect(mockSend).toHaveBeenCalledTimes(1);
});
it.each([{ ...input, roomId: "other" }, { ...input, dto: { content: "edited" } }])(
  "separates an edited message or new room %j", async next => {
    const result = open();
    mockSend.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toThrow("offline");
      await result.current.mutateAsync(next);
      await flushNotifications();
    });
    expect(mockSend.mock.calls[1][1].clientMessageId).not.toBe(mockSend.mock.calls[0][1].clientMessageId);
  },
);
