import { fireEvent, render, screen } from "@testing-library/react-native";
import { mockRouter } from "../../jest.setup";
import { ROUTES } from "@/constants/routes";
import { IdentityCard } from "@/features/profile/patient/IdentityCard";
import { VerificationCard } from "@/features/onboarding/VerificationCard";

it.each(["profile", "onboarding"])("keeps help available after retry on %s", (page) => {
  const retry = jest.fn();
  const router = mockRouter as unknown as ReturnType<typeof import("expo-router").useRouter>;
  render(page === "profile"
    ? <IdentityCard router={router} patient={null} state="unknown" isKycStarting={false}
        profileLoading={false} profileError={false} retryStatus={retry} />
    : <VerificationCard router={router} state="unknown" isKycRefetching={false}
        startKycMutation={{ isPending: false } as React.ComponentProps<typeof VerificationCard>["startKycMutation"]}
        isVerified={false} handleStartDidit={jest.fn()} handleRefreshStatus={retry} />);
  fireEvent.press(screen.getByText("Coba muat ulang"));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Mulai verifikasi e-KTP")).toBeNull();
  fireEvent.press(screen.getByText("Buka pusat bantuan"));
  expect(mockRouter.push).toHaveBeenCalledWith(ROUTES.PATIENT.HELP);
});
