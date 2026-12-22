import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PractitionerDashboardView } from "@/components/practitioner/dashboard/PractitionerDashboardView";

it.each(["PENDING", "REJECTED", "UNREGISTERED"] as const)(
  "shows the profile action without case controls for %s",
  status => {
    const onPress = jest.fn();
    render(<PractitionerDashboardView
      showPracticeActions={false}
      verificationBanner={{
        status, title: "Status praktik", subtitle: "Periksa profil",
        ctaLabel: "Buka profil", onPress,
      }}
    />);
    expect(screen.queryByText("Siap menerima kasus")).toBeNull();
    expect(screen.queryByText("Penawaran kasus baru")).toBeNull();
    fireEvent.press(screen.getByText("Buka profil"));
    expect(onPress).toHaveBeenCalledTimes(1);
  },
);

it("only offers case navigation after the practitioner becomes available", () => {
  const toggle = jest.fn();
  const open = jest.fn();
  const { rerender } = render(<PractitionerDashboardView showPracticeActions onToggleAvailability={toggle} />);
  expect(screen.queryByTestId("btn-view-new-offers")).toBeNull();
  fireEvent(screen.getByLabelText("Aktifkan penerimaan kasus"), "valueChange", true);
  expect(toggle).toHaveBeenCalledWith(true);
  rerender(<PractitionerDashboardView showPracticeActions isAvailable onViewOffers={open} />);
  fireEvent.press(screen.getByTestId("btn-view-new-offers"));
  expect(open).toHaveBeenCalledTimes(1);
});
