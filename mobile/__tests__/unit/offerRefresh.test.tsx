import React from "react";
import { act, renderHook } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMatchingOffers } from "@/hooks/queries/triage";

const mockOffers = jest.fn(async () => []);
jest.mock("@/api", () => ({ matchingService: { getMyOffers: () => mockOffers() } }));
jest.mock("@/services/war-room-socket", () => ({ warRoomSocketClient: {} }));

it("continues fetching War Room offers during one-second countdown renders", async () => {
  jest.useFakeTimers();
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  const view = renderHook(() => useMatchingOffers(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  try {
    await act(async () => { await jest.advanceTimersByTimeAsync(5); });
    expect(mockOffers).toHaveBeenCalledTimes(1);
    for (let second = 0; second < 12; second++) {
      await act(async () => { await jest.advanceTimersByTimeAsync(1000); });
      view.rerender({});
    }
    expect(mockOffers).toHaveBeenCalledTimes(2);
    view.unmount();
    await jest.advanceTimersByTimeAsync(15000);
    expect(mockOffers).toHaveBeenCalledTimes(2);
  } finally {
    client.clear();
    jest.useRealTimers();
  }
});
