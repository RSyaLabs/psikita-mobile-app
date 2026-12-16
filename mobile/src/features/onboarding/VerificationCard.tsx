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
  Badge,
  BadgeText,
} from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import type { usePatientOnboarding } from "./usePatientOnboarding";

export function VerificationCard({
  kycStatus,
  isKycRefetching,
  startKycMutation,
  isVerified,
  handleStartDidit,
  handleRefreshStatus,
}: Pick<ReturnType<typeof usePatientOnboarding>,
  "kycStatus" | "isKycRefetching" | "startKycMutation" | "isVerified" | "handleStartDidit" | "handleRefreshStatus"
>) {
  return (
    <Card className="bg-card rounded-2xl p-4 border border-border mb-5">
      <VStack space="sm">
        <HStack space="md" className="items-center justify-between">
          <HStack space="sm" className="items-center flex-1">
            <Box
              className={`w-10 h-10 rounded-xl items-center justify-center ${
                isVerified ? "bg-emerald-500/10" : "bg-amber-500/10"
              }`}
            >
              <AppIcon
                icon={isVerified ? ShieldCheck : ShieldAlert}
                size={22}
                color={isVerified ? "#10B981" : "#F59E0B"}
              />
            </Box>
            <VStack space="xs" className="flex-1">
              <Text size="sm" className="font-bold text-foreground">
                Status Verifikasi
              </Text>
              <Text size="sm" className="text-muted-foreground">
                {isVerified
                  ? "Identitas e-KTP Terverifikasi"
                  : kycStatus?.status === "PENDING"
                    ? "Sedang diproses..."
                    : "Belum diverifikasi"}
              </Text>
            </VStack>
          </HStack>
          <Badge
            variant="outline"
            className={`px-2.5 py-0.5 rounded-full ${
              isVerified
                ? "border-emerald-500/30 bg-emerald-500/10"
                : "border-amber-500/30 bg-amber-500/10"
            }`}
          >
            <BadgeText
              className={`text-sm font-bold ${
                isVerified ? "text-emerald-600" : "text-amber-600"
              }`}
            >
              {isVerified ? "TERVERIFIKASI" : "BELUM LENGKAP"}
            </BadgeText>
          </Badge>
        </HStack>

        {!isVerified && (
          <VStack space="sm" className="pt-2">
            <Text size="sm" className="text-muted-foreground leading-relaxed">
              Lakukan foto e-KTP dan pindai wajah untuk memvalidasi akun Anda.
            </Text>
            <Button
              size="lg"
              onPress={handleStartDidit}
              disabled={startKycMutation.isPending}
              className="w-full h-12 rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center"
            >
              {startKycMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <HStack space="xs" className="items-center">
                  <ButtonText className="text-primary-foreground font-bold text-base">
                    Mulai Verifikasi
                  </ButtonText>
                  <ButtonIcon as={ExternalLink} className="text-primary-foreground ml-1" />
                </HStack>
              )}
            </Button>

            <Button
              variant="outline"
              onPress={handleRefreshStatus}
              disabled={isKycRefetching}
              className="w-full h-11 rounded-xl border border-border bg-card flex-row items-center justify-center"
            >
              {isKycRefetching ? (
                <ActivityIndicator size="small" color="#4A3B6B" />
              ) : (
                <HStack space="xs" className="items-center">
                  <ButtonIcon as={RefreshCw} className="text-foreground mr-1" />
                  <ButtonText className="text-foreground font-semibold text-sm">
                    Cek Status
                  </ButtonText>
                </HStack>
              )}
            </Button>
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
