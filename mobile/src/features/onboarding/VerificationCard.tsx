import { VerificationHelp } from "@/features/onboarding/VerificationHelp";
import { verificationLabel } from "./verificationState";
import { ActivityIndicator } from "react-native";
import { ShieldCheck, ShieldAlert, ExternalLink, RefreshCw } from "lucide-react-native";
import {
  Box,
  Text,
  VStack,
  HStack,
  Button,
  ButtonText,
  ButtonIcon,
  Card,
} from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import type { usePatientOnboarding } from "./usePatientOnboarding";

export function VerificationCard({
  router, state,
  isKycRefetching,
  startKycMutation,
  isVerified,
  handleStartDidit,
  handleRefreshStatus,
}: Pick<ReturnType<typeof usePatientOnboarding>,
  "router" | "state" | "isKycRefetching" | "startKycMutation" | "isVerified" | "handleStartDidit" | "handleRefreshStatus"
>) {
  return (
    <Card className="bg-card rounded-2xl p-4 border border-border mb-5">
      <VStack space="sm">
        <HStack space="md" className="items-center justify-between">
          <HStack space="sm" className="items-center flex-1">
            <Box
              className={`w-10 h-10 rounded-xl items-center justify-center ${
                state === "verified" ? "bg-emerald-500/10" : "bg-amber-500/10"
              }`}
            >
              <AppIcon
                icon={state === "verified" ? ShieldCheck : ShieldAlert}
                size={22}
                color={state === "verified" ? "#10B981" : "#F59E0B"}
              />
            </Box>
            <VStack space="xs" className="flex-1">
              <Text size="sm" className="font-bold text-foreground">
                Verifikasi identitas
              </Text>
              <Text size="sm" className="text-muted-foreground">
                {verificationLabel[state]}
              </Text>
            </VStack>
          </HStack>
        </HStack>

        {!isVerified && (
          <VStack space="sm" className="pt-2">
            {state === "verified" && (
              <Text>Data e-KTP belum lengkap. Cek status atau hubungi bantuan.</Text>
            )}
            {(state === "new" || state === "declined") && <>
            <Text size="sm" className="text-muted-foreground leading-relaxed">
              Foto e-KTP Anda dan pindai wajah untuk memverifikasi identitas.
            </Text>
            <Button
              size="lg"
              onPress={handleStartDidit}
              disabled={startKycMutation.isPending}
              className="w-full min-h-[48px] h-auto py-2 rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center"
            >
              {startKycMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <HStack space="xs" className="items-center">
                  <ButtonText className="text-primary-foreground font-bold text-base shrink text-center">
                    Mulai verifikasi e-KTP
                  </ButtonText>
                  <ButtonIcon as={ExternalLink} className="text-primary-foreground ml-1" />
                </HStack>
              )}
            </Button>
            </>}

            <Button
              variant="outline"
              onPress={handleRefreshStatus}
              disabled={isKycRefetching}
              className="w-full min-h-[48px] rounded-xl border border-border bg-card flex-row items-center justify-center"
            >
              {isKycRefetching ? (
                <ActivityIndicator size="small" color="#4A3B6B" />
              ) : (
                <HStack space="xs" className="items-center">
                  <ButtonIcon as={RefreshCw} className="text-foreground mr-1" />
                  <ButtonText className="text-foreground font-semibold text-sm">
                    {state === "unknown" ? "Coba muat ulang" : "Cek status"}
                  </ButtonText>
                </HStack>
              )}
            </Button>
            {(state === "unknown" || state === "verified") && <VerificationHelp router={router} />}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
