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
import { useMyEarningsQuery } from "@/hooks/queries/payout";
import { ApiError } from "@/api/client";
import { practitionerPresenceSocketClient } from "@/services/practitioner-presence-socket";
import { useAuth } from "@/hooks/useAuth";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { DashboardConnectionState } from "@/components/common";

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function formatCurrencyAmount(amount: number, currency: string): string {
  const normalizedCurrency = currency.trim().toUpperCase() || "IDR";
  let formatter = currencyFormatters.get(normalizedCurrency);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: normalizedCurrency,
        maximumFractionDigits: 0,
      });
      currencyFormatters.set(normalizedCurrency, formatter);
    } catch {
      return `${normalizedCurrency} ${amount.toLocaleString("id-ID")}`;
    }
  }
  return formatter.format(amount);
}

export default function PractitionerDashboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ guest?: string }>();
  const isGuest = params.guest === "true";
  const { user } = useAuth();
  const isDashboardEnabled = Boolean(user) && !isGuest;
  const [showNotifModal, setShowNotifModal] = useState(false);
  const profileQuery = usePractitionerProfile({ enabled: isDashboardEnabled });
  const profile = profileQuery.data;
  const consultationsQuery = useConsultations({ enabled: isDashboardEnabled });
  const consultations = consultationsQuery.data;
  const isVerifiedPractitioner = profile?.verificationStatus === "VERIFIED";
  const offersQuery = useMatchingOffers({
    enabled: isDashboardEnabled && isVerifiedPractitioner,
  });
  const bankAccountQuery = usePayoutBankAccountQuery({
    enabled: isDashboardEnabled && isVerifiedPractitioner,
  });
  const bankData = bankAccountQuery.data;
  const earningsQuery = useMyEarningsQuery({
    enabled: isDashboardEnabled && isVerifiedPractitioner,
  });
  const changeAvailabilityMutation = useChangeAvailability();
  const dashboardQueries = [
    profileQuery,
    consultationsQuery,
    ...(isDashboardEnabled && isVerifiedPractitioner
      ? [offersQuery, bankAccountQuery, earningsQuery]
      : []),
  ];
  const retryDashboardQueries = () => {
    void Promise.allSettled(
      dashboardQueries.map((query) => query.refetch()),
    );
  };
  const connectionNotice = (
    <DashboardConnectionState
      isLoading={dashboardQueries.some((query) => query.isLoading)}
      hasError={dashboardQueries.some((query) => query.isError)}
      hasData={dashboardQueries.some((query) => query.data !== undefined)}
      onRetry={retryDashboardQueries}
    />
  );

  const verificationBanner: PractitionerVerificationBanner | undefined =
    !isGuest && profile !== undefined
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
  const canChangeAvailability = Boolean(
    isDashboardEnabled &&
      profile?.id &&
      isVerifiedPractitioner &&
      !profileQuery.isLoading &&
      !profileQuery.isError &&
      !changeAvailabilityMutation.isPending,
  );

  React.useEffect(() => {
    if (
      !isDashboardEnabled ||
      !profile?.id ||
      !isVerifiedPractitioner ||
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
  }, [isDashboardEnabled, isOnline, isVerifiedPractitioner, profile?.id]);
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
  const bankLabel = !isVerifiedPractitioner
    ? "Rekening tersedia setelah verifikasi"
    : bankAccountQuery.isLoading
      ? "Memuat status rekening"
      : bankAccountQuery.isError
        ? "Status rekening belum tersedia"
        : bankData?.status === "VERIFIED"
          ? "Rekening terverifikasi"
          : bankData?.status === "PENDING"
            ? "Rekening menunggu verifikasi"
            : bankData?.status === "NOT_CONFIGURED"
              ? "Rekening belum diatur"
              : bankData?.status === "REJECTED"
                  ? "Rekening ditolak"
                  : bankData?.status === "REVOKED"
                    ? "Rekening dicabut"
                    : "Status rekening belum tersedia";
  const incomeSummaryLabel = !isDashboardEnabled
    ? "Masuk sebagai praktisi untuk melihat saldo."
    : isGuest
    ? "Data saldo hanya tersedia untuk akun praktisi."
    : earningsQuery.data
      ? `${formatCurrencyAmount(
          earningsQuery.data.summary.available,
          earningsQuery.data.currency,
        )} tersedia${
          consultations
            ? ` · ${completedCount} sesi selesai`
            : ""
        } · ${bankLabel}`
      : earningsQuery.isLoading
        ? `Memuat saldo praktisi · ${bankLabel}`
        : earningsQuery.isError
          ? `Saldo belum tersedia · ${bankLabel}`
          : `Saldo tersedia setelah verifikasi · ${bankLabel}`;

  const handleToggleOnline = (val: boolean) => {
    if (isGuest || !user) {
      haptics.light();
      return;
    }
    if (profileQuery.isLoading || profileQuery.isError) {
      haptics.error();
      Alert.alert(
        "Status Profil Belum Tersedia",
        "Muat ulang dashboard sebelum mengubah status ketersediaan.",
      );
      void profileQuery.refetch();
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
    if (!isVerifiedPractitioner || changeAvailabilityMutation.isPending) return;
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
        connectionNotice={connectionNotice}
        doctorName={doctorName}
        isAvailable={isOnline}
        isAvailabilityEnabled={canChangeAvailability}
        isAvailabilityPending={changeAvailabilityMutation.isPending}
        availabilityHint={
          !isDashboardEnabled
            ? "Status ketersediaan tersedia setelah akun praktisi dimuat."
            : profile?.verificationStatus !== "VERIFIED"
            ? "Status siap menerima kasus aktif setelah verifikasi mitra disetujui."
            : "Kasus baru hanya masuk saat ini aktif."
        }
        verificationBanner={verificationBanner}
        pendingResultTitle={
          !consultations
            ? consultationsQuery.isError
              ? "Daftar sesi belum tersedia"
              : "Memuat status sesi"
            : pendingResultSession
            ? `Hasil sesi ${getPatientName(pendingResultSession.patientId, pendingResultSession.patientName)} belum dikirim`
            : nextActiveOrWaiting
              ? `${consultationList.filter((c) => c.status === "WAITING" || c.status === "ACTIVE").length} sesi aktif / terjadwal`
              : "Belum ada hasil tertunda"
        }
        pendingResultSubtitle={
          !consultations
            ? consultationsQuery.isError
              ? "Coba perbarui dashboard untuk memuat sesi praktisi."
              : "Status sesi sedang diperiksa agar tidak melewatkan hasil yang perlu dikirim."
            : pendingResultSession
            ? "Selesaikan dan kirim ringkasan hasil sesi agar pasien dapat segera menerimanya."
            : nextActiveOrWaiting
              ? "Buka daftar sesi aktif atau lanjutkan konsultasi yang terjadwal."
              : "Semua ringkasan hasil sesi Anda telah selesai dikirim."
        }
        pendingResultCta={
          !consultations
            ? consultationsQuery.isError
              ? "Coba lagi"
              : "Memuat…"
            : pendingResultSession
            ? "Selesaikan Hasil"
            : nextActiveOrWaiting
              ? "Buka Sesi Aktif"
              : "Lihat Daftar Kasus"
        }
        offerCount={
          !isDashboardEnabled ||
          offersQuery.isLoading ||
          (offersQuery.isError && !offersQuery.data)
            ? undefined
            : (offersQuery.data?.length ?? 0)
        }
        nextSessionLabel={
          !consultations
            ? consultationsQuery.isError
              ? "Jadwal belum tersedia — ketuk untuk mencoba lagi"
              : "Memuat jadwal sesi…"
            : nextActiveOrWaiting
            ? `${nextActiveOrWaiting.status === "ACTIVE" ? "Sedang berlangsung" : "Terjadwal"} · ${getPatientName(nextActiveOrWaiting.patientId, nextActiveOrWaiting.patientName)}`
            : "Belum ada sesi aktif — ketuk untuk lihat daftar sesi"
        }
        incomeSummaryLabel={incomeSummaryLabel}
        onToggleAvailability={handleToggleOnline}
        onOpenNotifications={() => {
          haptics.light();
          setShowNotifModal(true);
        }}
        onCompleteResults={() => {
          haptics.selection();
          if (!consultations) {
            void consultationsQuery.refetch();
            return;
          }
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
          if (!consultations) {
            void consultationsQuery.refetch();
            return;
          }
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
