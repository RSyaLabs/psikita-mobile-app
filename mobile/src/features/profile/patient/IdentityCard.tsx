import { VerificationHelp } from "@/features/onboarding/VerificationHelp";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Text, Card, VStack, Button, ButtonText } from "@/components/ui";
import { verificationLabel } from "@/features/onboarding/verificationState";
import type { usePatientAccount } from "./usePatientAccount";

export function IdentityCard({
  router, patient, state, isKycStarting, profileLoading, profileError, retryStatus,
}: Pick<ReturnType<typeof usePatientAccount>,
  "router" | "patient" | "state" | "isKycStarting" | "profileLoading" | "profileError" | "retryStatus"
>) {
  const loading = state === "loading" || profileLoading;
  const retry = state === "unknown" || profileError || patient === undefined;
  const action = retry ? "Coba muat ulang"
    : state === "pending" ? "Cek status"
    : state !== "verified" ? "Mulai verifikasi e-KTP"
    : patient === null ? "Lengkapi profil pasien" : null;

  function proceed() {
    haptics.selection();
    if (retry || state === "pending") return retryStatus();
    if (state === "verified") return router.push(ROUTES.PATIENT.ONBOARDING);
    router.push({ pathname: ROUTES.PATIENT.PROFILE, params: { kyc: "start" } });
  }

  return (
    <Card className="bg-white rounded-2xl p-4 border border-[#EBE7E0] shadow-xs mb-4">
      <VStack space="xs">
        <Text size="sm" bold className="text-[#75618E]">Verifikasi identitas</Text>
        <Text accessibilityLiveRegion="polite" className="font-semibold text-[#262130]">
          {verificationLabel[state]}
        </Text>
        {profileLoading && <Text>Memuat profil…</Text>}
        {profileError && !profileLoading && <Text>Profil belum bisa dimuat.</Text>}
        {!loading && action && (
          <Button onPress={proceed} disabled={isKycStarting}
            className="mt-3 bg-[#4A3B6B] rounded-xl h-auto min-h-[48px] py-2">
            <ButtonText className="text-white font-semibold text-sm text-center shrink">
              {action}
            </ButtonText>
          </Button>
        )}
        {!loading && retry && <VerificationHelp router={router} />}
      </VStack>
    </Card>
  );
}
