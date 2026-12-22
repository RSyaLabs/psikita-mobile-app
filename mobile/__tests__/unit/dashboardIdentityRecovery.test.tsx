import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import PatientDashboard from "@/features/dashboard/DashboardScreen";
import { useDashboard } from "@/features/dashboard/useDashboard";
import { ROUTES } from "@/constants/routes";
import { mockRouter } from "../../jest.setup";

jest.mock("@/features/dashboard/useDashboard", () => ({ useDashboard: jest.fn() }));
jest.mock("@/features/dashboard/EmergencyContacts", () => ({ EmergencyContacts: () => null }));
jest.mock("@/features/dashboard/VerificationPrompt", () => ({ VerificationPrompt: () => null }));

function showDashboard(authStatus: string) {
  const retryDashboardQueries = jest.fn();
  (useDashboard as jest.Mock).mockReturnValue({
    authStatus, router: mockRouter, user: authStatus === "authenticated" ? {} : null,
    verificationStatusQuery: { isError: true, isFetching: false },
    hasKycStatus: false, hasDashboardError: true, retryDashboardQueries,
  });
  render(<PatientDashboard />);
  return retryDashboardQueries;
}

it("offers only one retry when identity cannot load", () => {
  const retry = showDashboard("authenticated");
  expect(screen.queryByTestId("dashboard-connection-error")).toBeNull();
  fireEvent.press(screen.getByText("Cek status identitas"));
  expect(retry).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByText("Buka pusat bantuan"));
  expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.PATIENT.HELP);
});

it("offers login when queries cannot run without a user", () => {
  const retry = showDashboard("unauthenticated");
  fireEvent.press(screen.getByText("Masuk ke akun"));
  expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.AUTH.LOGIN);
  expect(retry).not.toHaveBeenCalled();
});

it("waits for session restoration before offering login", () => {
  showDashboard("loading");
  expect(screen.queryByText("Masuk ke akun")).toBeNull();
  expect(screen.getByText("Memeriksa status identitas")).toBeTruthy();
});
