import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ExploreActions } from "@/features/dashboard/ExploreActions";
import { SessionCompletedView } from "@/components/patient/chat/SessionCompletedView";
import { ROUTES } from "@/constants/routes";
import { mockRouter } from "../../jest.setup";

it("opens self screening separately from consultation and community", () => {
  render(<ExploreActions router={mockRouter} />);
  fireEvent.press(screen.getByLabelText("Tes mandiri"));
  expect(mockRouter.push).toHaveBeenLastCalledWith(ROUTES.PATIENT.SELF_SCREENING);
  fireEvent.press(screen.getByLabelText("Komunitas"));
  expect(mockRouter.push).toHaveBeenLastCalledWith(ROUTES.PATIENT.COMMUNITY);
});

it("offers history while offline and opens advice only when published", () => {
  const props = { onBackToHome: jest.fn(), onOpenHistory: jest.fn(), onViewResult: jest.fn() };
  const view = render(<SessionCompletedView {...props} offline />);
  expect(screen.queryByText("Hasil sedang disusun")).toBeNull();
  fireEvent.press(screen.getByText("Buka daftar sesi"));
  expect(props.onOpenHistory).toHaveBeenCalledTimes(1);
  expect(props.onViewResult).not.toHaveBeenCalled();
  view.rerender(<SessionCompletedView {...props} isResultReady />);
  fireEvent.press(screen.getByText("Lihat hasil konsultasi"));
  expect(props.onViewResult).toHaveBeenCalledTimes(1);
});
