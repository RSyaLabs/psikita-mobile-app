import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { RegisterStepRole } from "../../src/components/practitioner/register/RegisterStepRole";

it("offers a status check after verification starts", () => {
  const props = {
    practitionerType: "PSYCHOLOGIST" as const, onSelectType: jest.fn(),
    fullName: "", nik: "", degree: "", graduationYear: "", almamater: "", selectedSpecialty: "",
    onChangeFullName: jest.fn(), onChangeNik: jest.fn(), onChangeDegree: jest.fn(),
    onChangeGraduationYear: jest.fn(), onChangeAlmamater: jest.fn(), onSelectSpecialty: jest.fn(),
    onNext: jest.fn(), onStartDidit: jest.fn(), onRefreshDidit: jest.fn(),
  };
  const { rerender } = render(<RegisterStepRole {...props} />);
  expect(screen.queryByText("Cek Status")).toBeNull();
  fireEvent.press(screen.getByText("Verifikasi e-KTP"));
  expect(props.onStartDidit).toHaveBeenCalledTimes(1);
  rerender(<RegisterStepRole {...props} kycStatusLabel="PENDING" />);
  fireEvent.press(screen.getByText("Cek Status"));
  expect(screen.queryByText("Buka kembali verifikasi")).toBeNull();
  expect(props.onStartDidit).toHaveBeenCalledTimes(1);
  expect(props.onRefreshDidit).toHaveBeenCalledTimes(1);
  rerender(<RegisterStepRole {...props} isVerifiedDidit />);
  expect(screen.queryByText("Verifikasi e-KTP")).toBeNull();
});
