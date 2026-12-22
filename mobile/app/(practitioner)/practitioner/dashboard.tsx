import { bankStatus } from "@/features/practitioner/bankStatus";
import { useIsFocused } from "@react-navigation/native";
import { ErrorState, LoadingState } from "@/components/common";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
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

import { useAuth } from "@/hooks/useAuth";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { isConsultationPendingResult } from "@/utils/practitioner-session";

export default function PractitionerDashboardScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { user } = useAuth();
  const [showNotifModal, setShowNotifModal] = useState(false);
  const profileQuery = usePractitionerProfile({});
  const { data: profile, isSuccess: isProfileFetched } = profileQuery;
  const verified = Boolean(profile?.id && profile.verificationStatus === "VERIFIED");
  const sessions = useConsultations({ enabled: verified });
  const consultations = sessions.data;
  const offersEnabled = focused && verified && profile?.availabilityStatus === "AVAILABLE";
  const offersQuery = useMatchingOffers({ enabled: offersEnabled });
  const offerCount = offersEnabled && !offersQuery.isError && !offersQuery.isPaused
    ? offersQuery.data?.length : undefined;
  const { data: bankData, isError: bankError } = usePayoutBankAccountQuery({
    enabled: profile?.verificationStatus === "VERIFIED",
  });
  const changeAvailabilityMutation = useChangeAvailability();

  const verificationBanner: PractitionerVerificationBanner | undefined =
    isProfileFetched
      ? !profile?.id
        ? {
            status: "UNREGISTERED",
            title: "Profil Mitra Praktisi Belum Lengkap",
            subtitle:
              "Selesaikan verifikasi e-KTP dan lengkapi data STR/SIP Kemenkes agar akun Anda dapat diverifikasi.",
            ctaLabel: "Lengkapi Data & Verifikasi",
            onPress: () => router.push(ROUTES.PRACTITIONER.REGISTER as any),
          }
        : profile.verificationStatus === "PENDING"
          ? {
              status: "PENDING",
              title: "Menunggu Verifikasi Admin & e-KTP",
              subtitle:
                "Pengajuan mitra Anda sedang ditinjau. Pastikan verifikasi e-KTP dan berkas STR/SIP sudah dilengkapi.",
              ctaLabel: "Cek Kelengkapan & Verifikasi",
              onPress: () => router.push(ROUTES.PRACTITIONER.PROFILE as any),
            }
          : profile.verificationStatus === "REJECTED"
            ? {
                status: "REJECTED",
                title: "Pengajuan Mitra Perlu Perbaikan",
                subtitle:
                  "Periksa kembali kredensial STR/SIP dan verifikasi e-KTP Anda lalu ajukan ulang.",
                ctaLabel: "Perbaiki Profil & Kredensial",
                onPress: () => router.push(ROUTES.PRACTITIONER.PROFILE as any),
              }
            : profile.availabilityStatus === "SUSPENDED"
              ? {
                  status: "REJECTED",
                  title: "Akun Praktik Ditangguhkan",
                  subtitle:
                    "Sementara Anda tidak menerima penawaran kasus baru. Periksa profil atau hubungi tim dukungan.",
                  ctaLabel: "Buka Profil Praktisi",
                  onPress: () => router.push(ROUTES.PRACTITIONER.PROFILE as any),
                }
              : profile.availabilityStatus === "ON_LEAVE"
                ? {
                    status: "PENDING",
                    title: "Status Praktik Sedang Cuti",
                    subtitle:
                      "Aktifkan kesiapan praktik di menu Akun saat siap menerima sesi baru kembali.",
                    ctaLabel: "Atur Ketersediaan",
                    onPress: () => router.push(`${ROUTES.PRACTITIONER.PROFILE}?view=ketersediaan` as any),
                  }
                : undefined
      : undefined;

  const isOnline = profile?.availabilityStatus === "AVAILABLE";
  const doctorName =
    profile?.fullName || user?.email?.split("@")[0] || "Mitra Praktisi";

  const consultationList = consultations ?? [];
  const { getPatientName } = usePatientsMap(
    consultationList.map((c) => c.patientId),
  );
  const pendingResultSession = consultationList.find(isConsultationPendingResult);
  const activeOrWaitingSessions = consultationList.filter(
    (c) => c.status === "ACTIVE" || c.status === "WAITING",
  );
  const nextActiveOrWaiting =
    activeOrWaitingSessions.find((c) => c.status === "ACTIVE") ??
    activeOrWaitingSessions[0];
  const completedCount = consultationList.filter(
    (c) => c.status === "FINISHED",
  ).length;
  const bankLabel = "Rekening " + bankStatus(verified && !bankError ? bankData?.status : undefined).toLowerCase();

  const handleToggleOnline = (val: boolean) => {

    if (!profile?.id || !verified || profile.availabilityStatus === "SUSPENDED") {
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
            actionErrorMessage(err, "Gagal memperbarui status ketersediaan. Silakan coba lagi."),
          );
        },
      },
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "bottom"]}>
      {profileQuery.isError ? (
        <ErrorState fullScreen label="Profil belum bisa dimuat" onRetry={() => void profileQuery.refetch()} />
      ) : profileQuery.isPending ? (
        <LoadingState fullScreen label="Memeriksa status praktisi" />
      ) : verified && (sessions.isError || sessions.isPending) ? (
        <SafeAreaView style={{ flex: 1 }} edges={[]}>
          {sessions.isFetching || sessions.isPending
            ? <LoadingState fullScreen label="Memuat sesi dan hasil konsultasi" />
            : <ErrorState fullScreen label="Status sesi belum bisa dimuat" description="Coba lagi untuk memeriksa hasil yang belum terkirim." onRetry={() => void sessions.refetch()} />}
        </SafeAreaView>
      ) : (
      <PractitionerDashboardView
        showPracticeActions={verified}
        availabilityBusy={changeAvailabilityMutation.isPending}
        hasTask={Boolean(pendingResultSession || nextActiveOrWaiting)}
        showSessionShortcut={!nextActiveOrWaiting || Boolean(pendingResultSession)}
        doctorName={doctorName}
        isAvailable={isOnline}
        availabilityHint={
          profile?.verificationStatus !== "VERIFIED"
            ? "Status siap menerima kasus aktif setelah verifikasi mitra disetujui."
            : changeAvailabilityMutation.isPending
              ? "Memperbarui status…"
              : isOnline
                ? "Anda dapat menerima tawaran kasus baru."
                : "Aktifkan untuk menerima tawaran baru."
        }
        verificationBanner={verificationBanner}
        pendingResultTitle={
          pendingResultSession
            ? `Hasil sesi ${getPatientName(pendingResultSession.patientId, pendingResultSession.patientName)} belum dikirim`
            : nextActiveOrWaiting
              ? activeOrWaitingSessions.length > 1
                ? `${activeOrWaitingSessions.length} sesi perlu diperiksa`
                : nextActiveOrWaiting.status === "ACTIVE" ? "Sesi sedang berlangsung" : "Sesi menunggu"
              : "Belum ada hasil tertunda"
        }
        pendingResultSubtitle={
          pendingResultSession
            ? "Selesaikan dan kirim ringkasan hasil sesi agar pasien dapat segera menerimanya."
            : nextActiveOrWaiting
              ? activeOrWaitingSessions.length > 1
                ? "Pilih sesi yang ingin Anda buka."
                : getPatientName(nextActiveOrWaiting.patientId, nextActiveOrWaiting.patientName)
              : "Semua ringkasan hasil sesi Anda telah selesai dikirim."
        }
        pendingResultCta={
          pendingResultSession
            ? "Selesaikan Hasil"
            : nextActiveOrWaiting
              ? activeOrWaitingSessions.length > 1 ? "Pilih sesi" : "Buka sesi"
              : "Lihat Daftar Kasus"
        }
        offerCount={offerCount}
        nextSessionLabel={
          nextActiveOrWaiting
            ? `${nextActiveOrWaiting.status === "ACTIVE" ? "Sedang berlangsung" : "Menunggu"} · ${getPatientName(nextActiveOrWaiting.patientId, nextActiveOrWaiting.patientName)}`
            : "Belum ada sesi aktif"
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
          } else if (activeOrWaitingSessions.length > 1) {
            router.push(ROUTES.PRACTITIONER.CHAT as any);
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

      )}

      {/* Persistent Bottom Tab Bar */}
      <PractitionerTabBar activeTab="beranda" />

      {/* Notifications Modal */}
      <PractitionerNotifModal
        isOpen={showNotifModal}
        onClose={() => setShowNotifModal(false)}
        queueCount={offerCount}
        inactive={!offersEnabled && !profileQuery.isPending}
        retry={offersEnabled && (offersQuery.isError || offersQuery.isPaused) ? () => void offersQuery.refetch() : undefined}
        onOpenProfile={() => {
          setShowNotifModal(false);
          router.push(ROUTES.PRACTITIONER.PROFILE);
        }}
        onOpenWarRoom={() => {
          setShowNotifModal(false);
          router.push(ROUTES.PRACTITIONER.WAR_ROOM as any);
        }}
      />
    </SafeAreaView>
  );
}
