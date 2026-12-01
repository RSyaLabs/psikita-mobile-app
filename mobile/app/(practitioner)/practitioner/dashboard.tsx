import React, { useState } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  PractitionerDashboardView,
  type PractitionerVerificationBanner,
} from "@/components/practitioner/dashboard";
import { PractitionerNotifModal } from "@/components/modals";
import { PractitionerTabBar } from "@/components/navigation";
import {
  usePractitionerProfile,
  useChangeAvailability,
  useConsultations,
  useMatchingOffers,
  usePayoutBankAccountQuery,
  usePatientsMap,
} from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";
import { practitionerPresenceSocketClient } from "@/services/practitioner-presence-socket";
import { useAuth } from "@/hooks/useAuth";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";

export default function PractitionerDashboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ guest?: string }>();
  const isGuest = params.guest === "true";
  const { user } = useAuth();
  const [showNotifModal, setShowNotifModal] = useState(false);
  const {
    data: profile,
    isFetched: isProfileFetched,
  } = usePractitionerProfile();
  const { data: consultations } = useConsultations();
  const offersQuery = useMatchingOffers({
    enabled: !isGuest && profile?.verificationStatus === "VERIFIED",
  });
  const { data: bankData } = usePayoutBankAccountQuery();
  const changeAvailabilityMutation = useChangeAvailability();

  const verificationBanner: PractitionerVerificationBanner | undefined =
    !isGuest && isProfileFetched
      ? !profile?.id
        ? {
            status: "UNREGISTERED",
            title: "Profil Mitra Praktisi Belum Lengkap",
            subtitle:
              "Selesaikan verifikasi e-KTP Didit dan lengkapi data STR/SIP Kemenkes bersama agar akun Anda bisa diverifikasi Admin.",
            ctaLabel: "Lengkapi Data & Verifikasi Didit",
            onPress: () => router.push(ROUTES.PRACTITIONER.REGISTER as any),
          }
        : profile.verificationStatus === "PENDING"
          ? {
              status: "PENDING",
              title: "Menunggu Verifikasi Admin & e-KTP",
              subtitle:
                "Pengajuan mitra Anda sedang ditinjau. Pastikan verifikasi e-KTP Didit dan berkas STR/SIP sudah dilengkapi.",
              ctaLabel: "Cek Kelengkapan & Verifikasi",
              onPress: () => router.push(ROUTES.PRACTITIONER.PROFILE as any),
            }
          : profile.verificationStatus === "REJECTED"
            ? {
                status: "REJECTED",
                title: "Pengajuan Mitra Perlu Perbaikan",
                subtitle:
                  "Periksa kembali kredensial STR/SIP dan verifikasi e-KTP Didit Anda lalu ajukan ulang.",
                ctaLabel: "Perbaiki Profil & Kredensial",
                onPress: () => router.push(ROUTES.PRACTITIONER.PROFILE as any),
              }
            : undefined
      : undefined;

  const isOnline = profile?.availabilityStatus === "AVAILABLE";

  React.useEffect(() => {
    if (
      isGuest ||
      !profile?.id ||
      profile.verificationStatus !== "VERIFIED" ||
      !isOnline
    ) {
      practitionerPresenceSocketClient.disconnect();
      return;
    }

    void practitionerPresenceSocketClient.connect().catch(() => {
      // Keep dashboard responsive if realtime socket is temporarily unreachable.
    });

    return () => {
      practitionerPresenceSocketClient.disconnect();
    };
  }, [isGuest, isOnline, profile?.id, profile?.verificationStatus]);
  const doctorName =
    profile?.fullName || user?.email?.split("@")[0] || "Mitra Praktisi";

  const consultationList = consultations ?? [];
  const { getPatientName } = usePatientsMap(
    consultationList.map((c) => c.patientId),
  );
  const isConsultationPendingResult = (c: (typeof consultationList)[number]) => {
    if (c.status !== "FINISHED") return false;
    const rs = c.resultStatus?.trim().toUpperCase();
    if (rs === "SUBMITTED" || rs === "RESULT_SUBMITTED") return false;
    if (rs === "PENDING_RESULT" || rs === "PENDING") return true;
    return !c.note && !c.patientFacingAdvice;
  };
  const pendingResultSession = consultationList.find(isConsultationPendingResult);
  const nextActiveOrWaiting = consultationList.find(
    (c) => c.status === "ACTIVE" || c.status === "WAITING",
  );
  const completedCount = consultationList.filter(
    (c) => c.status === "FINISHED",
  ).length;
  const bankLabel =
    bankData?.status === "VERIFIED"
      ? "Rekening terverifikasi"
      : bankData?.status === "PENDING"
        ? "Rekening menunggu verifikasi"
        : "Rekening belum diatur";

  const handleToggleOnline = (val: boolean) => {
    if (isGuest) {
      haptics.light();
      return;
    }
    if (!profile?.id) {
      haptics.error();
      Alert.alert(
        "Profil Belum Aktif",
        "Lengkapi pendaftaran atau verifikasi profil praktisi sebelum mengubah status ketersediaan.",
      );
      return;
    }
    haptics.light();
    changeAvailabilityMutation.mutate(
      {
        practitionerId: profile.id,
        status: val ? "AVAILABLE" : "INACTIVE",
      },
      {
        onError: (err: unknown) => {
          haptics.error();
          Alert.alert(
            "Gagal Mengubah Status",
            err instanceof ApiError
              ? err.message
              : "Tidak dapat memperbarui status ketersediaan di server.",
          );
        },
      },
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "bottom"]}>
      <PractitionerDashboardView
        doctorName={doctorName}
        isAvailable={isOnline}
        availabilityHint={
          !isGuest && profile?.verificationStatus !== "VERIFIED"
            ? "Status siap menerima kasus aktif setelah verifikasi mitra disetujui."
            : "Kasus baru hanya masuk saat ini aktif."
        }
        verificationBanner={verificationBanner}
        pendingResultTitle={
          pendingResultSession
            ? `Hasil sesi ${getPatientName(pendingResultSession.patientId, pendingResultSession.patientName)} belum dikirim`
            : nextActiveOrWaiting
              ? `${consultationList.filter((c) => c.status === "WAITING" || c.status === "ACTIVE").length} sesi aktif / terjadwal`
              : "Belum ada hasil tertunda"
        }
        pendingResultSubtitle={
          pendingResultSession
            ? "Selesaikan dan kirim ringkasan hasil sesi agar pasien dapat segera menerimanya."
            : nextActiveOrWaiting
              ? "Buka daftar sesi aktif atau lanjutkan konsultasi yang terjadwal."
              : "Semua ringkasan hasil sesi Anda telah selesai dikirim."
        }
        pendingResultCta={
          pendingResultSession
            ? "Selesaikan Hasil"
            : nextActiveOrWaiting
              ? "Buka Sesi Aktif"
              : "Lihat Daftar Kasus"
        }
        offerCount={isGuest ? undefined : (offersQuery.data?.length ?? 0)}
        nextSessionLabel={
          nextActiveOrWaiting
            ? `${nextActiveOrWaiting.status === "ACTIVE" ? "Sedang berlangsung" : "Terjadwal"} · ${getPatientName(nextActiveOrWaiting.patientId, nextActiveOrWaiting.patientName)}`
            : "Belum ada sesi aktif — ketuk untuk lihat daftar sesi"
        }
        incomeSummaryLabel={`${completedCount} sesi selesai · ${bankLabel}`}
        onToggleAvailability={handleToggleOnline}
        onOpenNotifications={() => {
          haptics.light();
          setShowNotifModal(true);
        }}
        onCompleteResults={() => {
          haptics.selection();
          if (pendingResultSession?.id) {
            router.push({
              pathname: ROUTES.PRACTITIONER.DIAGNOSIS,
              params: { consultationId: pendingResultSession.id },
            } as any);
          } else if (nextActiveOrWaiting?.id) {
            router.push({
              pathname: ROUTES.PRACTITIONER.CHAT,
              params: { consultationId: nextActiveOrWaiting.id },
            } as any);
          } else {
            router.push({
              pathname: ROUTES.PRACTITIONER.WAR_ROOM,
              params: { view: "my-cases" },
            } as any);
          }
        }}
        onViewOffers={() => {
          haptics.medium();
          router.push(ROUTES.PRACTITIONER.WAR_ROOM as any);
        }}
        onOpenNextSession={() => {
          haptics.selection();
          if (nextActiveOrWaiting?.id) {
            router.push({
              pathname: ROUTES.PRACTITIONER.CHAT,
              params: { consultationId: nextActiveOrWaiting.id },
            } as any);
          } else {
            router.push(ROUTES.PRACTITIONER.CHAT as any);
          }
        }}
        onViewIncome={() => {
          haptics.selection();
          router.push(ROUTES.PRACTITIONER.HISTORY as any);
        }}
      />

      {/* Persistent Bottom Tab Bar */}
      <PractitionerTabBar activeTab="beranda" />

      {/* Notifications Modal */}
      <PractitionerNotifModal
        isOpen={showNotifModal}
        onClose={() => setShowNotifModal(false)}
        queueCount={isGuest ? undefined : (offersQuery.data?.length ?? 0)}
        onOpenWarRoom={() => {
          setShowNotifModal(false);
          router.push(ROUTES.PRACTITIONER.WAR_ROOM as any);
        }}
      />
    </SafeAreaView>
  );
}
