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
