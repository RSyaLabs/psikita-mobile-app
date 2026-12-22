import { registrationIdentity } from "@/features/onboarding/verifiedIdentity";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PersonalDataView } from "@/components/patient/account/PersonalDataView";
import { patientRegistration, patientContactUpdate, samePhone } from "@/features/profile/patient/contact";
import { patientService } from "@/api/patient.service";

const dto = {
  firstName: "Nama", lastName: "Uji", birthDate: "1990-04-12", gender: "FEMALE",
  nik: "1234567890123456", phoneNumber: "0812-3456-7890", address: "Alamat uji",
  medicalRecordNumber: "rm-abcd", healthCoverageType: "BPJS", healthInsuranceId: "0001234567890",
};

it("keeps verified identity read-only and preserves phone edits after refetch", () => {
  const onSave = jest.fn();
  const data = { fullName: "Nama Uji", birthDate: "12/04/1990", email: "test@example.org", phone: "081234567890" };
  const form = render(<PersonalDataView initialData={data} onSave={onSave} />);
  for (const field of ["input-fullname", "input-email", "input-birthdate"]) {
    expect(screen.getByTestId(field).props.editable).toBe(false);
  }
  expect(screen.queryByText("Ganti foto")).toBeNull();
  fireEvent.changeText(screen.getByTestId("input-phone"), "081234567899");
  form.rerender(<PersonalDataView initialData={{ ...data, phone: "081234567888" }} onSave={onSave} />);
  fireEvent.press(screen.getByText("Simpan"));
  expect(onSave).toHaveBeenCalledWith({ phone: "081234567899" });
});

it.each(["firstName", "lastName", "birthDate", "nik", "gender"])(
  "does not fabricate a missing %s", field => {
    expect(patientRegistration.safeParse({ ...dto, [field]: "" }).success).toBe(false);
  });

it("keeps identifiers distinct, normalizes telephone and rejects protected edits", () => {
  expect(patientRegistration.parse(dto)).toMatchObject({
    phoneNumber: "081234567890", medicalRecordNumber: "RM-ABCD", healthInsuranceId: "0001234567890",
  });
  expect(samePhone("+62 81234567890", dto.phoneNumber)).toBe(true);
  expect(patientContactUpdate.safeParse({ phoneNumber: dto.phoneNumber, firstName: "Other" }).success).toBe(false);
  expect(patientContactUpdate.safeParse({ phoneNumber: "123" }).success).toBe(false);
});

it.each([{ patientId: "different" }, { phoneNumber: "081234567899" }])(
  "does not report a mismatched profile as saved", async change => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ ...dto, fullName: "Nama Uji", status: "ACTIVE", patientId: "patient", ...change }),
    });
    await expect(patientService.updateProfile("patient", { phoneNumber: dto.phoneNumber })).rejects.toThrow();
  });

describe("registration identity from Core", () => {
  it("requires the verified identity, even after returning from Didit", () => {
    expect(registrationIdentity({ status: "PENDING", identity: dto })).toBeUndefined();
    expect(registrationIdentity({ status: "VERIFIED", identity: { ...dto, lastName: null } })).toBeUndefined();
    expect(registrationIdentity({ status: "VERIFIED", identity: dto })).toEqual({
      firstName: dto.firstName, lastName: dto.lastName, fullName: "Nama Uji",
      birthDate: dto.birthDate, nik: dto.nik,
    });
  });
});

it("accepts registration without an MRN or a BPJS number", () => {
  const payload = {
    ...dto,
    medicalRecordNumber: " ",
    healthCoverageType: undefined,
    healthInsuranceId: undefined,
  };
  const serialized = JSON.parse(JSON.stringify(patientRegistration.parse(payload)));
  expect(serialized).not.toHaveProperty("medicalRecordNumber");
  expect(serialized).not.toHaveProperty("healthCoverageType");
  expect(serialized).not.toHaveProperty("healthInsuranceId");
});

it("keeps the editor open during a pending save", () => {
  const exit = jest.fn();
  render(<PersonalDataView isSaving onBack={exit} onCancel={exit} />);
  fireEvent.press(screen.getByLabelText("Kembali"));
  fireEvent.press(screen.getByLabelText("Batal"));
  expect(exit).not.toHaveBeenCalled();
});
