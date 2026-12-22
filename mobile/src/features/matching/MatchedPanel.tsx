import { formatRupiah } from "@/utils/format";
import { PractitionerProfileButton } from "@/features/consultation/patient/PractitionerProfileButton";
import { Star, ArrowRight } from "lucide-react-native";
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
} from "@/components/ui";
import { ROUTES } from "@/constants/routes";

import type { useMatching } from "./useMatching";

export function MatchedPanel({
  router,
  checking,
  waitingRoom,
  room,
  patientConsultations,
  matchingDetail,
  existingWaitingConsultation,
  resolvedPractitionerId,
  allocatedPractitioner,
  resolvedDoctorName,
  resolvedDoctorTitle,
  resolvedDoctorRating,
  resolvedSessionDuration,
  canRequestConsultation,
  handleContinue,
}: Pick<ReturnType<typeof useMatching>,
  "router" | "waitingRoom" | "room" | "checking" | "patientConsultations" | "matchingDetail" | "existingWaitingConsultation" | "resolvedPractitionerId" | "allocatedPractitioner" | "resolvedDoctorName" | "resolvedDoctorTitle" | "resolvedDoctorRating" | "resolvedSessionDuration" | "canRequestConsultation" | "handleContinue"
>) {
  const refreshing = !canRequestConsultation &&
    (waitingRoom.isFetching || matchingDetail.isFetching || patientConsultations.isFetching);
  const refresh = () => {
    void waitingRoom.refetch({ cancelRefetch: false });
    if (room?.matchingRequestId) void matchingDetail.refetch({ cancelRefetch: false });
    void patientConsultations.refetch({ cancelRefetch: false });
  };

  const selected = matchingDetail.data?.packageSelection;
  return (
    <VStack space="lg" className="py-2">
      <VStack space="xs" className="items-center">
        <Heading size="xl" bold className="text-foreground text-center">
          Praktisi ditemukan
        </Heading>
        <Text size="sm" className="text-muted-foreground text-center px-2">
          {selected?.currency === "IDR" ? `${selected.name} · ${formatRupiah(selected.amount)} (harga paket)`
            : !canRequestConsultation
            ? "Sesi sedang disiapkan. Biaya akan tampil sebelum pembayaran."
            : existingWaitingConsultation
            ? "Anda bisa melihat biaya sebelum membayar."
            : "Periksa sesi untuk melihat biaya sebelum membayar."}
        </Text>
      </VStack>

      {((resolvedDoctorName && resolvedDoctorName !== "Praktisi") || resolvedPractitionerId) && (
        <Card className="bg-card rounded-xl p-4 border border-border/80 shadow-xs gap-3">
          <HStack space="md" className="items-center">
            <Box className="w-14 h-14 rounded-xl bg-primary/10 items-center justify-center border border-primary/20">
              <Text size="lg" bold className="text-primary font-bold">
                {(resolvedDoctorName || "Praktisi").charAt(0)}
              </Text>
            </Box>
            <VStack space="xs" className="flex-1">
              <Heading size="md" bold className="text-foreground">
                {resolvedDoctorName || "Praktisi"}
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
              {resolvedPractitionerId && (
                <PractitionerProfileButton
                  practitionerId={resolvedPractitionerId}
                  query={allocatedPractitioner}
                  name={resolvedDoctorName || "Praktisi"}
                  title={resolvedDoctorTitle}
                  rating={resolvedDoctorRating}
                />
              )}
            </VStack>
          </HStack>
        </Card>
      )}
      {resolvedSessionDuration != null && (
        <Text className="text-muted-foreground text-center">
          Durasi konsultasi {resolvedSessionDuration} menit
        </Text>
      )}

      <VStack space="xs" className="w-full mt-2">
        <Button
          size="lg"
          isDisabled={checking || refreshing}
          onPress={canRequestConsultation ? handleContinue : refresh}
          className="w-full rounded-xl bg-primary min-h-[48px] h-auto py-3 flex-row items-center justify-center active:opacity-90 shadow-xs"
        >
          {checking || refreshing ? (
            <>
              <ButtonSpinner />
              <ButtonText className="text-white ml-2">Memeriksa sesi…</ButtonText>
            </>
          ) : !canRequestConsultation ? (
            <ButtonText className="text-white">Perbarui status</ButtonText>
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
        onPress={() => router.replace(ROUTES.PATIENT.DASHBOARD)}
        className="w-full rounded-xl border-border/80 bg-card h-12 flex-row items-center justify-center mt-1"
      >
        <ButtonText className="text-foreground font-semibold text-sm">
          Kembali ke Beranda
        </ButtonText>
      </Button>
    </VStack>
  );
}
