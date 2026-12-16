import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { DeclineAssessment } from "@/features/consultation/patient/DeclineAssessment";
import { assessments } from "@/api/consultation/assessments";
import { psychometricsService } from "@/api/psychometrics.service";
import { queryKeys } from "@/hooks/useQueryKeys";

const mockRequest = jest.fn();
jest.mock("@/api/client", () => ({
  ...jest.requireActual("@/api/client"),
  apiRequest: async (path: string, options: { body?: string; adapter: (value: unknown) => unknown }) =>
    options.adapter(await mockRequest(path, options.body && JSON.parse(options.body))),
}));

const assigned = { id: "a", consultationId: "c", typeCode: "GAD7", typeVersion: 2, status: "ASSIGNED" };
beforeEach(() => mockRequest.mockReset());

it("uses the allowed session catalog and fetches exactly the version assigned", async () => {
  const catalog = [{ code: "GAD7", name: "GAD-7", version: 2 }];
  mockRequest.mockResolvedValueOnce(catalog).mockResolvedValueOnce(assigned)
    .mockResolvedValueOnce({ typeCode: "GAD7", version: 1 });
  await expect(assessments.getAssessmentInstruments("c")).resolves.toEqual(catalog);
  expect(mockRequest.mock.calls[0][0]).toBe("/consultations/c/assessments/instruments");
  await assessments.assignAssessment("c", { typeCode: "GAD7", version: 2 });
  await expect(psychometricsService.getInstrumentForm("GAD7", undefined, 2)).rejects.toThrow(/Versi/);
  expect(mockRequest.mock.calls[2][0]).toBe("/psychometrics/types/GAD7/form?version=2");
});

it("rejects mixed-session lists and does not infer success from an empty answer response", async () => {
  mockRequest.mockResolvedValueOnce([assigned, { ...assigned, consultationId: "other" }])
    .mockResolvedValueOnce({}).mockResolvedValueOnce({ ...assigned, status: "COMPLETED" });
  await expect(assessments.getAssessments("c")).rejects.toThrow();
  await expect(assessments.answerAssessment("c", "a", { q1: 0 })).rejects.toThrow();
  await expect(assessments.answerAssessment("c", "a", { q1: 0 })).resolves.toMatchObject({ status: "COMPLETED" });
});

it.each(["    ", "abcd", "x".repeat(501)])("rejects an invalid reason before sending", async reason => {
  await expect(assessments.declineAssessment("c", "a", reason)).rejects.toThrow();
  expect(mockRequest).not.toHaveBeenCalled();
});

it("keeps a failed decline editable and accepts only the matching confirmed response", async () => {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity }, queries: { gcTime: Infinity } } });
  const key = queryKeys.consultations.assessments("c");
  client.setQueryData(key, [assigned]);
  mockRequest.mockResolvedValueOnce({ ...assigned, id: "other", status: "DECLINED" })
    .mockResolvedValueOnce({ ...assigned, status: "DECLINED" });
  const view = render(
    <QueryClientProvider client={client}>
      <DeclineAssessment consultationId="c" assessmentId="a" />
    </QueryClientProvider>,
  );
  fireEvent.press(screen.getByText("Tolak asesmen"));
  const input = screen.getByLabelText("Alasan menolak asesmen");
  fireEvent.changeText(input, "  Belum siap  ");
  fireEvent.press(screen.getByText("Konfirmasi penolakan"));
  expect(await screen.findByText(/Penolakan belum terkonfirmasi/)).toBeTruthy();
  expect(input.props.value).toBe("  Belum siap  ");
  expect(client.getQueryData(key)).toEqual([assigned]);
  fireEvent.press(screen.getByText("Konfirmasi penolakan"));
  await waitFor(() => expect(client.getQueryData(key)).toEqual([{ ...assigned, status: "DECLINED" }]));
  expect(mockRequest).toHaveBeenLastCalledWith("/consultations/c/assessments/a/decline", { reason: "Belum siap" });
  view.unmount();
  client.clear();
});
