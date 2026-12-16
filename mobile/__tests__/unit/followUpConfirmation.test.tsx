import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useMyFollowUps } from "@/hooks/queries/followup";
import { followUpService, type FollowUpDto } from "@/api/followup.service";

const held: FollowUpDto = {
  id: "fu", patientId: "p", practitionerId: "doc", originConsultationId: "origin",
  consultationId: "next", status: "BOOKED", durationMinutes: 60, requiresAdminReview: false,
  validFrom: "2026-12-13T17:00:00Z", validUntil: "2026-12-24T01:00:00Z",
  holdExpiresAt: "2026-12-14T17:20:00Z",
};
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("stops checking a paid booking only after the follow-up itself is confirmed", async () => {
  jest.useFakeTimers({ now: Date.parse("2026-12-14T17:00:00Z") });
  const fetch = jest.spyOn(followUpService, "getMyFollowUps")
    .mockResolvedValueOnce([held])
    .mockResolvedValue([{ ...held, status: "CONFIRMED" }]);
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  const { result, rerender } = renderHook(
    ({ watchBookings }) => useMyFollowUps({ watchBookings }), {
      initialProps: { watchBookings: false },
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    },
  );
  await waitFor(() => expect(result.current.data?.[0].status).toBe("BOOKED"));
  await act(async () => { await jest.advanceTimersByTimeAsync(20000); });
  expect(fetch).toHaveBeenCalledTimes(1);
  rerender({ watchBookings: true });
  await act(async () => { await jest.advanceTimersByTimeAsync(10100); });
  await waitFor(() => expect(result.current.data?.[0].status).toBe("CONFIRMED"));
  await act(async () => { await jest.advanceTimersByTimeAsync(30000); });
  expect(fetch).toHaveBeenCalledTimes(2);
});
