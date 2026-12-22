import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ProfileHeader } from "@/features/profile/patient/ProfileHeader";
import { AccountSettings } from "@/features/profile/patient/AccountSettings";
import { ROUTES } from "@/constants/routes";
import { mockRouter } from "../../jest.setup";

it("shows only the patient name and role beside the avatar", () => {
  render(<ProfileHeader patientName="Nadia Putri" avatarData={undefined} />);
  expect(screen.getByText("Nadia Putri")).toBeTruthy();
  expect(screen.getByText("Pasien")).toBeTruthy();
  expect(screen.queryByText("Ubah profil")).toBeNull();
});

it("keeps one edit action in settings and does not duplicate the fallback name", () => {
  render(<>
    <ProfileHeader patientName="Pasien" avatarData={undefined} />
    <AccountSettings router={mockRouter} patientEmail="nadia@example.test" />
  </>);
  expect(screen.getAllByText("Pasien")).toHaveLength(1);
  expect(screen.getByText("nadia@example.test")).toBeTruthy();
  expect(screen.queryByText(/terverifikasi/i)).toBeNull();
  fireEvent.press(screen.getByLabelText("Ubah profil dan data medis"));
  expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.PATIENT.EDIT_PROFILE);
});
