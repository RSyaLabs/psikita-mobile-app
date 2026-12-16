import { ActivityIndicator } from "react-native";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Text, Card, VStack, HStack, Button, ButtonText, Badge, BadgeText } from "@/components/ui";
import type { usePatientAccount } from "./usePatientAccount";

export function IdentityCard({ router, patient, kycStatus, isKycStarting, isKycVerified, pending }: Pick<ReturnType<typeof usePatientAccount>,
  "router" | "patient" | "kycStatus" | "isKycStarting" | "isKycVerified" | "pending"
>) {
  return (
    <Card className="bg-white rounded-2xl p-4 border border-[#EBE7E0] shadow-xs mb-4">
      <VStack space="xs">
        <HStack space="xs" className="items-center justify-between mb-1">
          <Text
            size="sm"
            bold
            className="text-[#75618E] uppercase tracking-wider"
          >
            VERIFIKASI IDENTITAS
          </Text>
          <Badge
            variant="outline"
            className={
              isKycVerified
                ? "border-emerald-300 bg-emerald-50 rounded-full px-2.5 py-1"
                : "border-amber-300 bg-amber-50 rounded-full px-2.5 py-1"
            }
          >
            <BadgeText
              className={
                isKycVerified
                  ? "text-emerald-800 text-sm font-semibold"
                  : "text-amber-800 text-sm font-semibold"
              }
            >
              {isKycVerified
                ? "Terverifikasi"
                : kycStatus?.status === "PENDING"
                  ? "Menunggu tinjauan"
                  : kycStatus?.status === "DECLINED"
                    ? "Perlu verifikasi ulang"
                    : "Belum diverifikasi"}
            </BadgeText>
          </Badge>
        </HStack>

        <Text size="sm" className="text-[#555060] font-medium leading-relaxed">
          {isKycVerified
            ? "Identitasmu sudah terverifikasi."
            : "Verifikasi identitasmu untuk melindungi akun dan data medismu."}
        </Text>

        {isKycVerified && !patient?.id && (
          <Button
            onPress={() => {
              haptics.selection();
              router.push(ROUTES.PATIENT.ONBOARDING as any);
            }}
            className="mt-3 bg-[#4A3B6B] rounded-xl h-11 flex-row items-center justify-center"
          >
            <ButtonText className="text-white font-semibold text-sm">
              Lengkapi Profil Pasien
            </ButtonText>
          </Button>
        )}

        {!isKycVerified && (
          <Button
            onPress={() => {
              haptics.selection();
              router.push({
                pathname: ROUTES.PATIENT.PROFILE,
                params: { kyc: pending ? "reviewing" : "start" },
              } as any);
            }}
            disabled={isKycStarting}
            className="mt-3 bg-[#4A3B6B] rounded-xl h-11 flex-row items-center justify-center shadow-xs"
          >
            {isKycStarting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <ButtonText className="text-white font-semibold text-sm">
                {pending ? "Lihat status verifikasi" : "Verifikasi Sekarang"}
              </ButtonText>
            )}
          </Button>
        )}
      </VStack>
    </Card>
  );
}
