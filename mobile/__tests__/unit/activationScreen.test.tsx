import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { ActivateInApp } from "@/features/auth/registration/ActivateInApp";
import { authService } from "@/api/auth.service";

jest.mock("@/api/client", () => ({ WEB_BASE_URL: "https://staging.seraphany.id" }));
jest.mock("@/api/auth.service", () => ({
  authService: { confirmActivation: jest.fn(), resendActivation: jest.fn() },
}));

it("rejects external links, keeps input on failure and confirms only after retry", async () => {
  const onSuccess = jest.fn();
  const view = render(<ActivateInApp onSuccess={onSuccess} />);
  fireEvent.press(view.getByText("Aktivasi lewat aplikasi"));
  const input = view.getByLabelText("Tautan aktivasi");
  const submit = () => fireEvent.press(view.getByText("Aktifkan akun"));
  fireEvent.changeText(input, "https://example.org/");
  submit();
  expect(authService.confirmActivation).not.toHaveBeenCalled();
  const token = "ab".repeat(32);
  fireEvent.changeText(input, "https://staging.seraphany.id/activate?token=" + token);
  jest.mocked(authService.confirmActivation).mockRejectedValueOnce(new Error("timeout"));
  submit();
  await view.findByText(/Aktivasi belum terkonfirmasi/);
  expect(onSuccess).not.toHaveBeenCalled();
  jest.mocked(authService.confirmActivation).mockResolvedValueOnce(undefined);
  submit();
  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  expect(authService.confirmActivation).toHaveBeenLastCalledWith(token);
});
