import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { ProfessionalProfileView } from "@/components/practitioner/profile/ProfessionalProfileView";
import { practitionerService } from "@/api/practitioner.service";

const profile = {
  id: "doc", userId: "user", type: "PSYCHOLOGIST", fullName: "Nama Uji",
  fullNameWithTitle: "Nama Uji, M.Psi.", nik: "1234567890123456", nikVerificationStatus: "VERIFIED",
  taxIdentificationNumber: "12345", availabilityStatus: "AVAILABLE", verificationStatus: "VERIFIED",
  averageRating: 0, educations: [], experiences: [],
};
const response = (value: unknown) => ({
  ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => value,
});

it.each([false, true])("keeps the edited name through a refresh and shows role credentials (psychiatrist %s)", async psychiatrist => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  const props = { onBack: jest.fn(), onCancel: jest.fn(), onSave, psychiatrist };
  const form = render(<ProfessionalProfileView {...props} initialName="Nama Uji" />);
  expect(screen.getByText("Profil profesional")).toBeTruthy();
  expect(screen.getByText("KREDENSIAL")).toBeTruthy();
  expect(screen.getByText(psychiatrist ? "SIP" : "SIPP")).toBeTruthy();
  expect(Boolean(screen.queryByText("STR"))).toBe(psychiatrist);
  expect(screen.queryByText("Bio singkat")).toBeNull();
  expect(screen.queryByText("Ganti foto")).toBeNull();
  fireEvent.changeText(screen.getByDisplayValue("Nama Uji"), "Nama Baru");
  form.rerender(<ProfessionalProfileView {...props} initialName="Nama sebelumnya" />);
  fireEvent.press(screen.getByLabelText("Simpan Profil"));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ displayName: "Nama Baru" }));
});

it("checks the practitioner and saved name before success", async () => {
  const fetch = global.fetch as jest.Mock;
  const dto = { fullNameWithTitle: profile.fullNameWithTitle };
  fetch.mockResolvedValueOnce(response({ ...profile, id: "wrong" }))
    .mockResolvedValueOnce(response({ ...profile, fullNameWithTitle: "Old" }))
    .mockResolvedValueOnce(response(profile));
  await expect(practitionerService.updateProfile("doc", dto)).rejects.toThrow();
  await expect(practitionerService.updateProfile("doc", dto)).rejects.toThrow();
  await expect(practitionerService.updateProfile("doc", dto)).resolves.toMatchObject({ id: "doc", title: dto.fullNameWithTitle });
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual(dto);
});
