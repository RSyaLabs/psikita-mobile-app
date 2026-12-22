import React, { useCallback, useState } from "react";
import { Alert, BackHandler, Linking } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";
import {
  ArrowLeft,
  Download,
  Headphones,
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
} from "@/components/ui";
import {
  ReferralBannerAlert,
  ReferralHospitalCard,
  ReferralSatuSehatCard,
  ReferralFaqAccordion,
  CareTeamModal,
} from "@/components/patient/referral";
import { haptics } from "@/utils/haptics";
import { useReferral } from "@/hooks/useApiQueries";
import { ROUTES } from "@/constants";
import { safeNavigateBack } from "@/utils/navigation";

function verifiedHttpsUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
      return parsed.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export default function ReferralScreen() {
  const router = useRouter();
  const [showCareTeamModal, setShowCareTeamModal] = useState(false);
  const { consultationId: consultationIdParam, referralId: referralIdParam } =
    useLocalSearchParams<{
      consultationId?: string | string[];
      referralId?: string | string[];
    }>();
  const consultationId = Array.isArray(consultationIdParam)
    ? consultationIdParam[0]
    : consultationIdParam;
  const referralId = Array.isArray(referralIdParam)
    ? referralIdParam[0]
    : referralIdParam;
  const goBack = useCallback(
    () => safeNavigateBack(router, ROUTES.PATIENT.PROFILE),
    [router],
  );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (showCareTeamModal) setShowCareTeamModal(false);
        else goBack();
        return true;
      });
      return () => sub.remove();
    }, [goBack, showCareTeamModal]),
  );

  const {
    data: rawReferral,
    isLoading,
    isError,
    refetch,
  } = useReferral(consultationId, referralId);
  const referral =
    rawReferral && consultationId && rawReferral.consultationId === consultationId &&
    (referralId === undefined || rawReferral.id === referralId) &&
    ["SENT", "ACCEPTED", "COMPLETED"].includes(rawReferral.currentStatus ?? "")
      ? rawReferral
      : null;

  if (consultationId && isLoading) {
    return (
      <LoadingState
        label="Memuat detail rujukan"
        fullScreen
        onBack={goBack}
      />
    );
  }

  if (consultationId && isError) {
    return (
      <ErrorState
        label="Detail rujukan gagal dimuat"
        retryLabel="Coba lagi"
        onRetry={() => void refetch()}
        fullScreen
        onBack={goBack}
      />
    );
  }

  const hospitalName =
    referral?.targetHospital ||
    "Rujukan rumah sakit belum tersedia";
  const department =
    referral?.targetDepartment || "Poliklinik belum tersedia";
  const reasonText =
    referral?.reasonName && referral?.reasonDescription
      ? `${referral.reasonName} — ${referral.reasonDescription}`
      : referral?.reasonName ||
        referral?.reasonDescription ||
        "Alasan rujukan belum tersedia";
  const diagnosisIcd =
    referral?.icd10Code && referral?.icd10Description
      ? `${referral.icd10Code} (${referral.icd10Description})`
      : referral?.icd10Code || undefined;
  const verifiedLetterUrl = verifiedHttpsUrl(referral?.letterUrl);

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Top Bar */}
      <Box className="bg-primary px-5 py-4 rounded-b-3xl">
        <HStack space="md" className="items-center">
          <Pressable
            onPress={goBack}
            className="w-12 h-12 items-center justify-center -ml-2 active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Kembali"
          >
            <ArrowLeft size={22} color="#FFFFFF" />
          </Pressable>
          <Heading size="md" bold className="text-primary-foreground">
            Rujukan rumah sakit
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
        {Boolean(referral) && <ReferralBannerAlert />}

        {(!consultationId || !referral) && (
          <Card className="bg-card rounded-2xl p-4 border border-border gap-1 mb-3.5">
            <Text size="sm" bold className="text-foreground">
              Surat rujukan belum tersedia
            </Text>
            <Text size="sm" className="text-muted-foreground">
              Buka riwayat konsultasi dan pilih sesi yang menerbitkan surat rujukan.
            </Text>
          </Card>
        )}

        {Boolean(referral) && (
          <>
            <ReferralHospitalCard
              hospitalName={hospitalName}
              department={department}
              reasonText={reasonText}
              diagnosisIcd={diagnosisIcd}
              referralNumber={referral?.referralNumber}
              statusLabel={referral?.currentStatus === "COMPLETED" ? "Selesai"
                : referral?.currentStatus === "ACCEPTED" ? "Diterima" : "Terkirim"}
            />

            <ReferralSatuSehatCard
              bpjsBridgeStatus={
                referral?.bpjsCovered
                  ? "Ditanggung BPJS"
                  : "Belum terkonfirmasi dari server"
              }
              satuSehatId={
                referral?.qrCodeUrl
                  ? "Tersedia dari server"
                  : "Belum tersedia"
              }
            />
          </>
        )}

        <ReferralFaqAccordion />

        {/* Official Letter CTA (only when server provides a verified HTTPS letterUrl) */}
        {Boolean(referral) && (
          verifiedLetterUrl ? (
            <Button
              size="lg"
              onPress={async () => {
                haptics.medium();
                try {
                  await Linking.openURL(verifiedLetterUrl);
                } catch {
                  Alert.alert(
                    "Surat belum bisa dibuka",
                    "Tidak dapat membuka tautan surat rujukan resmi saat ini.",
                  );
                }
              }}
              accessibilityLabel="Buka surat rujukan resmi"
              className="w-full h-[50px] bg-primary rounded-xl flex-row items-center justify-center gap-2 mb-3.5 active:opacity-90"
            >
              <ButtonIcon as={Download} color="#FFFFFF" />
              <ButtonText className="text-white font-semibold text-sm">
                Buka surat rujukan resmi
              </ButtonText>
            </Button>
          ) : (
            <Card className="bg-muted rounded-2xl p-3.5 border border-border mb-3.5">
              <Text size="sm" className="text-muted-foreground font-medium">
                Surat rujukan PDF resmi belum diterbitkan oleh server.
              </Text>
            </Card>
          )
        )}

        {/* CS Card */}
        <Card className="bg-card rounded-2xl p-4 border border-border">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bantuan pendampingan rujukan RS"
            onPress={() => {
              haptics.light();
              setShowCareTeamModal(true);
            }}
            className="flex-row items-center justify-between active:opacity-80"
          >
            <HStack space="md" className="items-center flex-1 mr-2">
              <Headphones size={20} color="#4A3B6B" />
              <VStack space="xs" className="flex-1">
                <Text size="sm" bold className="text-foreground">
                  Butuh bantuan menggunakan surat ini?
                </Text>
                <Text size="sm" className="text-muted-foreground font-medium">
                  Hubungi tim bantuan SeraPhany.
                </Text>
              </VStack>
            </HStack>
            <ChevronRight size={18} color="#4B4656" />
          </Pressable>
        </Card>
      </ScrollView>

      <CareTeamModal
        isOpen={showCareTeamModal}
        onClose={() => setShowCareTeamModal(false)}
      />
    </SafeAreaView>
  );
}
