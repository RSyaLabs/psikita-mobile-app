import { UserCheck, Star, ArrowRight } from "lucide-react-native";
import {
  Box,
  Button,
  ButtonIcon,
  ButtonSpinner,
  ButtonText,
  Card,
  HStack,
  Heading,
  Text,
  VStack,
  Badge,
  BadgeText,
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { safeNavigateBack } from "@/utils/navigation";
import type { useMatching } from "./useMatching";

export function MatchedPanel({
  router,
  checking,
  patientConsultations,
  matchingDetail,
  existingWaitingConsultation,
  resolvedPractitionerId,
  resolvedDoctorName,
  resolvedDoctorTitle,
  resolvedDoctorRating,
  resolvedSessionDuration,
  canRequestConsultation,
  handleContinue,
}: Pick<ReturnType<typeof useMatching>,
  "router" | "checking" | "patientConsultations" | "matchingDetail" | "existingWaitingConsultation" | "resolvedPractitionerId" | "resolvedDoctorName" | "resolvedDoctorTitle" | "resolvedDoctorRating" | "resolvedSessionDuration" | "canRequestConsultation" | "handleContinue"
>) {
  return (
    <VStack space="lg" className="py-2">
      <Box className="w-20 h-20 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 items-center justify-center self-center my-2">
        <UserCheck size={36} color="#059669" />
      </Box>

      <VStack space="xs" className="items-center text-center">
        <Badge
          variant="outline"
          className="bg-emerald-50 border-emerald-200 rounded-lg px-3 py-1 mb-1"
        >
          <BadgeText className="text-sm font-bold text-emerald-700">
            PRAKTISI DITEMUKAN
          </BadgeText>
        </Badge>
        <Heading size="xl" bold className="text-foreground text-center">
          Status konsultasi
        </Heading>
        <Text size="sm" className="text-muted-foreground text-center px-2">
          {existingWaitingConsultation
            ? "Periksa status konsultasi untuk melanjutkan."
            : "Kami sedang memeriksa apakah sesi sudah tersedia."}
        </Text>
      </VStack>

      {resolvedDoctorName && (
        <Card className="bg-card rounded-xl p-4 border border-border/80 shadow-xs gap-3">
          <HStack space="md" className="items-center">
            <Box className="w-14 h-14 rounded-xl bg-primary/10 items-center justify-center border border-primary/20">
              <Text size="lg" bold className="text-primary font-bold">
                {resolvedDoctorName.charAt(0)}
              </Text>
            </Box>
            <VStack space="xs" className="flex-1">
              <Heading size="md" bold className="text-foreground">
                {resolvedDoctorName}
              </Heading>
              {resolvedDoctorTitle && resolvedDoctorTitle !== resolvedDoctorName && (
                <Text size="sm" className="text-muted-foreground font-medium">{resolvedDoctorTitle}</Text>
              )}
              <HStack space="xs" className="items-center mt-0.5">
                {resolvedDoctorRating !== undefined && (
                  <>
                    <Star size={14} color="#D97706" fill="#D97706" />
                    <Text size="sm" bold className="text-foreground font-semibold">
                      {resolvedDoctorRating.toFixed(1)}
                    </Text>
                  </>
                )}
              </HStack>
            </VStack>
          </HStack>
        </Card>
      )}
      <Card className="w-full bg-card rounded-xl p-4 border border-border/80 shadow-xs gap-2.5">
        <Text size="sm" className="font-bold text-foreground uppercase tracking-wider">
          RINCIAN SESI
        </Text>
        <HStack space="sm" className="justify-between items-center py-1 border-b border-border/50">
          <Text size="sm" className="text-muted-foreground">
            Layanan
          </Text>
          <Text size="sm" className="font-semibold text-foreground">
            Konsultasi
          </Text>
        </HStack>
        <HStack space="sm" className="justify-between items-center py-1 border-b border-border/50">
          <Text size="sm" className="text-muted-foreground">
            Format
          </Text>
          <Text size="sm" className="font-semibold text-foreground">
            Chat pribadi
          </Text>
        </HStack>
        {resolvedSessionDuration != null && (
          <HStack space="sm" className="justify-between items-center py-1">
            <Text size="sm" className="text-muted-foreground">Durasi</Text>
            <Text size="sm" className="font-semibold text-foreground">
              {resolvedSessionDuration} menit
            </Text>
          </HStack>
        )}
      </Card>

      <VStack space="xs" className="w-full mt-2">
        <Button
          size="lg"
          isDisabled={
            !canRequestConsultation ||
            patientConsultations.isFetching ||
            (matchingDetail.isLoading && !resolvedPractitionerId && !existingWaitingConsultation?.id)
          }
          onPress={handleContinue}
          className="w-full rounded-xl bg-primary h-12 flex-row items-center justify-center active:opacity-90 shadow-xs"
        >
          {checking || patientConsultations.isFetching ||
          (matchingDetail.isLoading && !resolvedPractitionerId && !existingWaitingConsultation?.id) ? (
            <ButtonSpinner />
          ) : (
            <>
              <ButtonText className="text-white font-bold text-base mr-1">
                {existingWaitingConsultation ? "Lanjutkan konsultasi" : "Periksa status sesi"}
              </ButtonText>
              <ButtonIcon as={ArrowRight} color="#FFFFFF" />
            </>
          )}
        </Button>
      </VStack>

      <Button
        variant="outline"
        size="lg"
        onPress={() => safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD)}
        className="w-full rounded-xl border-border/80 bg-card h-12 flex-row items-center justify-center mt-1"
      >
        <ButtonText className="text-foreground font-semibold text-sm">
          Kembali ke Beranda
        </ButtonText>
      </Button>
    </VStack>
  );
}
