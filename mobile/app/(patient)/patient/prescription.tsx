import React, { useMemo, useState } from "react";
import { ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  FileText,
  Pill,
  QrCode,
  AlertTriangle,
  MapPin,
  Download,
  ChevronRight,
} from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  Card,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonText,
  ButtonIcon,
  ScrollView,
  Progress,
  ProgressFilledTrack,
} from "@/components/ui";
import { PharmacyPartnerModal } from "@/components/modals";
import { AppIcon } from "@/components/common/AppIcon";
import type { PatientConsultationResultDto } from "@/api/patient.service";
import { usePatientResults } from "@/hooks/useApiQueries";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants";
import { safeNavigateBack } from "@/utils/navigation";

const PRESCRIPTION_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Aktif",
  CLAIMED: "Diklaim",
  USED: "Sudah Ditebus",
  EXPIRED: "Kedaluwarsa",
  REVOKED: "Dicabut",
};

function formatDateLabel(rawDate?: string | null): string {
  if (!rawDate) return "-";
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function PrescriptionResultCard({
  result,
  isPrimary,
}: {
  result: PatientConsultationResultDto;
  isPrimary?: boolean;
}) {
  const statusLabel = result.prescriptionStatus
    ? (PRESCRIPTION_STATUS_LABELS[result.prescriptionStatus] ?? result.prescriptionStatus)
    : "Tersedia";

  return (
    <Card
      className={
        isPrimary
          ? "bg-primary rounded-3xl p-4 mb-3.5 border-0"
          : "bg-card rounded-3xl p-4 mb-3.5 border border-border"
      }
    >
      <VStack space="md">
        <HStack space="xs" className="items-center justify-between">
          <HStack space="xs" className="items-center flex-1 mr-2">
            <AppIcon
              icon={FileText}
              size={18}
              color={isPrimary ? "#FFFFFF" : undefined}
              tone={isPrimary ? undefined : "primary"}
            />
            <Text
              size="sm"
              className={`font-bold text-sm flex-shrink ${
                isPrimary ? "text-primary-foreground" : "text-foreground"
              }`}
              numberOfLines={1}
            >
              {result.prescriptionCode || `Konsultasi ${result.consultationId}`}
            </Text>
          </HStack>
          <Box
            className={`px-2.5 py-1 rounded-full ${
              isPrimary ? "bg-primary-foreground/20" : "bg-muted"
            }`}
          >
            <Text
              size="sm"
              className={`font-semibold ${
                isPrimary ? "text-primary-foreground" : "text-foreground"
              }`}
            >
              {statusLabel}
            </Text>
          </Box>
        </HStack>

        <VStack space="xs">
          <Text
            size="sm"
            className={`font-semibold ${
              isPrimary ? "text-primary-foreground/95" : "text-foreground"
            }`}
          >
            {result.practitionerName}
          </Text>
          <Text
            size="sm"
            className={isPrimary ? "text-primary-foreground/80" : "text-muted-foreground"}
          >
            Sesi {formatDateLabel(result.sessionDate)}
            {result.prescriptionExpiresAt
              ? ` · Berlaku s/d ${formatDateLabel(result.prescriptionExpiresAt)}`
              : ""}
          </Text>
        </VStack>

        <Box
          className={`rounded-2xl p-3 ${
            isPrimary ? "bg-primary-foreground/10" : "bg-muted"
          }`}
        >
          <Text
            size="sm"
            className={`leading-relaxed ${
              isPrimary ? "text-primary-foreground/95" : "text-foreground"
            }`}
          >
            {result.patientFacingAdvice ||
              "Tunjukkan kode resep di bawah ini kepada apoteker untuk penebusan obat."}
          </Text>
        </Box>

        {result.prescriptionCode && (
          <Box
            className={`rounded-2xl p-3 ${
              isPrimary ? "bg-primary-foreground/10" : "bg-muted"
            }`}
          >
            <HStack space="md" className="items-center">
              <Box className="p-2 bg-card rounded-xl">
                <AppIcon icon={QrCode} size={36} tone="foreground" />
              </Box>
              <VStack space="xs" className="flex-1">
                <Text
                  size="sm"
                  bold
                  className={isPrimary ? "text-primary-foreground" : "text-foreground"}
                >
                  Kode tebus apotek: {result.prescriptionCode}
                </Text>
                <Text
                  size="sm"
                  className={`font-medium ${
                    isPrimary ? "text-primary-foreground/80" : "text-muted-foreground"
                  }`}
                >
                  Tunjukkan kode ini di RS atau apotek rekanan SeraPhany
                </Text>
              </VStack>
            </HStack>
          </Box>
        )}
      </VStack>
    </Card>
  );
}

export default function PrescriptionScreen() {
  const router = useRouter();
  const [showPharmacyModal, setShowPharmacyModal] = useState(false);

  // Pasien membaca kode resep melalui endpoint patient-safe GET /patient/me/results
  const { data: results, isLoading, isError, error } = usePatientResults();

  const prescriptionResults = useMemo(() => {
    const withCode = (results ?? []).filter((item) =>
      Boolean(item.prescriptionCode && item.prescriptionCode.trim().length > 0),
    );
    return [...withCode].sort((a, b) => {
      const aActive = a.prescriptionStatus === "ACTIVE" ? 1 : 0;
      const bActive = b.prescriptionStatus === "ACTIVE" ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime();
    });
  }, [results]);

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Top Bar */}
      <Box className="bg-primary px-5 py-4 rounded-b-3xl">
        <HStack space="md" className="items-center">
          <Pressable
            onPress={() => {
              haptics.light();
              safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
            }}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            className="p-1 -ml-1 active:opacity-70"
          >
            <ArrowLeft size={22} color="#FFFFFF" />
          </Pressable>
          <Heading size="md" bold className="text-primary-foreground">
            Resep digital
          </Heading>
        </HStack>
      </Box>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Loading / Error / Empty / Prescription Results */}
        {isLoading ? (
          <Box className="bg-card rounded-3xl p-8 items-center justify-center border border-border my-6">
            <ActivityIndicator size="small" />
            <Text size="sm" className="text-muted-foreground text-center mt-3">
              Memuat resep digital Anda...
            </Text>
          </Box>
        ) : isError ? (
          <Box className="bg-card rounded-3xl p-6 items-center justify-center border border-border my-6">
            <AppIcon icon={AlertTriangle} size={24} tone="foreground" />
            <Heading size="sm" bold className="text-foreground text-center mt-2">
              Gagal Memuat Resep
            </Heading>
            <Text size="sm" className="text-muted-foreground text-center mt-1">
              {error?.message || "Silakan coba beberapa saat lagi."}
            </Text>
          </Box>
        ) : prescriptionResults.length === 0 ? (
          <Box className="bg-card rounded-3xl p-8 items-center justify-center border border-border my-6">
            <Box className="w-14 h-14 rounded-2xl bg-muted items-center justify-center mb-3">
              <Pill size={24} className="text-secondary" />
            </Box>
            <Heading size="sm" bold className="text-foreground text-center">
              Belum Ada Resep Digital Aktif
            </Heading>
            <Text
              size="sm"
              className="text-muted-foreground text-center mt-1 leading-relaxed"
            >
              Resep obat digital akan otomatis diterbitkan oleh dokter/psikiater
              setelah konsultasi selesai.
            </Text>
          </Box>
        ) : (
          prescriptionResults.map((item, idx) => (
            <PrescriptionResultCard
              key={item.consultationId}
              result={item}
              isPrimary={idx === 0}
            />
          ))
        )}

        {/* Dose Alert */}
        <Card className="bg-muted rounded-2xl p-3.5 mb-3.5 border border-border">
          <HStack space="sm" className="items-center">
            <AppIcon icon={AlertTriangle} size={20} tone="foreground" />
            <Text size="sm" bold className="text-foreground flex-1">
              Jangan ubah dosis tanpa konsultasi dokter
            </Text>
          </HStack>
        </Card>

        {/* Pharmacy Card */}
        <Card className="bg-card rounded-2xl p-4 border border-border mb-3.5">
          <Pressable
            onPress={() => {
              haptics.light();
              setShowPharmacyModal(true);
            }}
            className="flex-row items-center justify-between active:opacity-80"
          >
            <HStack space="md" className="items-center flex-1 mr-2">
              <AppIcon icon={MapPin} size={20} tone="primary" />
              <VStack space="xs">
                <Text size="sm" bold className="text-foreground">
                  Apotek pilihan belum tersedia
                </Text>
                <Text size="sm" className="text-muted-foreground font-medium">
                  Detail apotek belum tersedia
                </Text>
              </VStack>
            </HStack>
            <AppIcon icon={ChevronRight} size={18} tone="muted" />
          </Pressable>
        </Card>

        {/* Save CTA */}
        <Button
          size="lg"
          isDisabled
          onPress={() => haptics.error()}
          accessibilityLabel="Simpan resep belum tersedia"
          className="!opacity-100 w-full h-[50px] bg-muted rounded-xl flex-row items-center justify-center gap-2 mb-3.5"
        >
          <ButtonIcon as={Download} className="text-muted-foreground" />
          <ButtonText className="text-muted-foreground font-semibold text-sm">
            Simpan resep belum tersedia
          </ButtonText>
        </Button>

        {/* Adherence Card */}
        <Card className="bg-card rounded-2xl p-4 border border-border">
          <VStack space="xs">
            <Text size="sm" bold className="text-foreground">
              Kepatuhan minum obat
            </Text>
            <Progress
              value={0}
              className="w-full h-2 bg-muted rounded-full my-1"
            >
              <ProgressFilledTrack className="bg-secondary" />
            </Progress>
            <Text size="sm" className="text-muted-foreground">
              Data kepatuhan belum tersedia
            </Text>
          </VStack>
        </Card>
      </ScrollView>

      {/* Modals */}
      <PharmacyPartnerModal
        isOpen={showPharmacyModal}
        onClose={() => setShowPharmacyModal(false)}
        onOpenMaps={() => {
          setShowPharmacyModal(false);
        }}
      />
    </SafeAreaView>
  );
}
