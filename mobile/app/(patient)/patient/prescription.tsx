import { usePatientPrescriptions } from "@/features/prescription/usePatientPrescriptions";
import { actionErrorMessage } from "@/utils/action-error-message";
import React from "react";
import { ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  FileText,
  Pill,
  QrCode,
  AlertTriangle,
} from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  Card,
  VStack,
  HStack,
  Pressable,
  ScrollView,
} from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import type { PatientConsultationResultDto } from "@/api/patient.service";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants";
import { safeNavigateBack } from "@/utils/navigation";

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
  code,
  onOpen,
  isDetail,
}: {
  result: PatientConsultationResultDto;
  isPrimary?: boolean;
  code?: string;
  onOpen: () => void;
  isDetail: boolean;
}) {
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
              Resep digital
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
              Aktif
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
            {result.practitionerName || "Praktisi"}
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
            {result.patientFacingAdvice}
          </Text>
        </Box>

        {!code ? (
          <Pressable accessibilityRole="button" onPress={onOpen} className="py-3">
            <Text bold className={isPrimary ? "text-primary-foreground" : "text-primary"}>
              {isDetail ? "Kode belum tersedia. Coba lagi" : "Lihat kode tebus"}
            </Text>
          </Pressable>
        ) : (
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
                  Kode tebus apotek: {code}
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
  const { consultationId } = useLocalSearchParams<{ consultationId?: string }>();
  const { scoped, id, prescriptionResults, code, isLoading, isError, error, retry } =
    usePatientPrescriptions(consultationId);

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
            className="w-12 h-12 items-center justify-center -ml-2 active:opacity-70"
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
              {actionErrorMessage(error, "Resep belum bisa dimuat. Silakan coba beberapa saat lagi.")}
            </Text>
            {(!scoped || id) ? (
              <Pressable accessibilityRole="button" onPress={retry} className="py-3">
                <Text bold>Coba lagi</Text>
              </Pressable>
            ) : null}
          </Box>
        ) : prescriptionResults.length === 0 ? (
          <Box className="bg-card rounded-3xl p-8 items-center justify-center border border-border my-6">
            <Box className="w-14 h-14 rounded-2xl bg-muted items-center justify-center mb-3">
              <Pill size={24} color="#75618E" />
            </Box>
            <Heading size="sm" bold className="text-foreground text-center">
              Belum Ada Resep Digital Aktif
            </Heading>
            <Text
              size="sm"
              className="text-muted-foreground text-center mt-1 leading-relaxed"
            >
              Resep aktif dari psikiater akan muncul di sini.
            </Text>
          </Box>
        ) : (
          prescriptionResults.map((item, idx) => (
            <PrescriptionResultCard
              key={item.consultationId}
              result={item}
              code={code}
              isDetail={scoped}
              onOpen={scoped ? retry : () => router.push({
                pathname: ROUTES.PATIENT.PRESCRIPTION,
                params: { consultationId: item.consultationId },
              })}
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

      </ScrollView>

    </SafeAreaView>
  );
}
