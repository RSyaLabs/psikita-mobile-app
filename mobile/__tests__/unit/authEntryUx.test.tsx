import IndexGatewayScreen from "../../app/index";
import { fireEvent, render } from "@testing-library/react-native";
import { mockRouter } from "../../jest.setup";
import { ROUTES } from "@/constants/routes";
import { EnglishLegalLinks } from "@/features/auth/registration/EnglishLegalLinks";
import ResetPasswordScreen from "@/features/auth/reset/ResetPasswordScreen";

jest.mock("@/hooks/useAuth", () => ({ useAuth: () => ({}) }));

it("offers an email request instead of claiming a code was sent without an address", () => {
  const view = render(<ResetPasswordScreen />);
  expect(view.queryByText(/sudah dikirim/)).toBeNull();
  fireEvent.press(view.getByText("Masukkan email"));
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: ROUTES.AUTH.FORGOT_PASSWORD,
    params: { mode: "otp" },
  });
});

it("opens both English policies on request", () => {
  const open = jest.fn();
  const view = render(<EnglishLegalLinks openUrl={open} />);
  expect(view.queryByText("Privacy Policy")).toBeNull();
  fireEvent.press(view.getByText("Terms & privacy in English"));
  fireEvent.press(view.getByText("Terms of Service"));
  fireEvent.press(view.getByText("Privacy Policy"));
  expect(open).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/en\/terms-of-service$/));
  expect(open).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/en\/privacy-policy$/));
});

it("keeps consultation and practitioner login separate from self screening", () => {
  const view = render(<IndexGatewayScreen />);
  fireEvent.press(view.getByText("Masuk untuk konsultasi"));
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: ROUTES.AUTH.LOGIN, params: { redirect: "consultation" } });
  {
    mockRouter.push.mockClear();
    fireEvent.press(view.getByText("Masuk sebagai praktisi"));
    expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.AUTH.LOGIN);
  }
  fireEvent.press(view.getByText("Masuk untuk tes mandiri"));
  expect(mockRouter.push).toHaveBeenLastCalledWith({
    pathname: ROUTES.AUTH.LOGIN, params: { redirect: ROUTES.PATIENT.SELF_SCREENING },
  });
});
