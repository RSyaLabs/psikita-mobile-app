import { canManageAvailability } from "./availabilityAccess";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { displayWeek } from "@/features/practitioner/schedules";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ROUTES } from "@/constants";
import { haptics } from "@/utils/haptics";
import { authService } from "@/api/auth.service";
import { practitionerService } from "@/api/practitioner.service";
import {
  usePractitionerProfile,
  useChangeAvailability,
  useMyAvatar,
  useStartPractitionerVerification,
  useConsultations,
  usePayoutBankAccountQuery,
  usePatientsMap,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { useAuth } from "@/hooks/useAuth";
export type ProfileActiveView =
  | "account-hub"
  | "ketersediaan"
  | "jadwal"
  | "ubah-jam"
  | "profil-profesional"
  | "pengaturan";

export function usePractitionerAccount() {
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; day?: string }>();
  const [activeView, setActiveView] = useState<ProfileActiveView>(
    (params.view as ProfileActiveView) || "account-hub",
  );
  const { data: profile, refetch: refetchProfile } = usePractitionerProfile({
    enabled: true,
  });
  const { data: avatarData } = useMyAvatar({ enabled: true });
  const { data: consultations } = useConsultations({ enabled: profile?.verificationStatus === "VERIFIED" });
  const { getPatientName } = usePatientsMap(
    (consultations ?? []).map((c) => c.patientId),
  );
  const canReadBank = profile?.verificationStatus === "VERIFIED";
  const { data: bankData, isError: bankFailed, isLoading: bankLoading } =
    usePayoutBankAccountQuery({ enabled: canReadBank });
  const { user, signOut, setAppRole } = useAuth();
  const queryClient = useQueryClient();
  const changeAvailabilityMutation = useChangeAvailability();
  const startPractitionerVerification = useStartPractitionerVerification();

  const [selectedDay, setSelectedDay] = useState<string>(
    params.day || "Senin",
  );
  const scheduleQuery = useQuery({
    queryKey: ["weeklySchedule", user?.id, profile?.id],
    enabled: Boolean(user && canManageAvailability(profile) && (activeView === "ketersediaan" || activeView === "ubah-jam")),
    queryFn: ({ signal }) => practitionerService.getMySchedules(signal),
    retry: false,
  });
  const weeklySchedules = displayWeek(scheduleQuery.data?.schedules ?? []);
  const savingWeek = React.useRef(false);

  useEffect(() => {
    if (params.view) {
      setActiveView(params.view as ProfileActiveView);
    }
  }, [params.view]);

  useEffect(() => {
    if (params.day) {
      setSelectedDay(params.day);
    }
  }, [params.day]);

  const fullName =
    profile?.title || profile?.fullName || "Praktisi";
  const roleLabel =
    profile?.type === "PSYCHIATRIST" ? "Psikiater" : profile?.type === "PSYCHOLOGIST" ? "Psikolog" : "Praktisi";
  const title = roleLabel;
  const avatarUrl = avatarData?.avatarUrl;

  const handleVerifyCredentials = async () => {
    haptics.selection();
    if (!profile?.id) {
      Alert.alert("Profil Belum Tersedia", "Profil praktisi belum ditemukan.");
      return;
    }
    try {
      const session = await startPractitionerVerification.mutateAsync(profile.id);
      await launchDiditVerification(session, {
        onApproved: () => {
          haptics.success();
          void refetchProfile();
          Alert.alert(
            "Verifikasi Identitas Berhasil",
            "Identitas klinis Anda telah terverifikasi.",
          );
        },
        onCompleted: () => {
          void refetchProfile();
        },
        onError: (err) => {
          haptics.error();
          Alert.alert("Kendala Verifikasi", actionErrorMessage(err, "Verifikasi identitas belum bisa dimulai. Silakan coba lagi."));
        },
      });
    } catch (err: unknown) {
      const message =
        actionErrorMessage(err, "Gagal memulai sesi verifikasi kredensial.");
      Alert.alert("Kendala Verifikasi", message);
    }
  };

  const scheduleAppointments = React.useMemo(() => {
    return (consultations ?? [])
      .filter((c) => c.status === "WAITING" || c.status === "ACTIVE")
      .map((c) => {
        const rawDate = c.startedAt || c.createdAt;
        const d = rawDate ? new Date(rawDate) : null;
        const validDate = d && !Number.isNaN(d.getTime()) ? d : null;
        return {
          id: c.id,
          dayLabel: validDate
            ? validDate.toLocaleDateString("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "short",
              })
            : "Terjadwal",
          timeLabel: validDate
            ? validDate.toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "09.00",
          patientName: getPatientName(c.patientId, c.patientName),
          subtitle: c.status === "ACTIVE" ? "Sesi aktif" : "Sesi terjadwal",
          status: "confirmed" as const,
        };
      });
  }, [consultations, getPatientName]);

  const bankStatusText =
    !canReadBank ? "Menunggu verifikasi mitra" :
    bankLoading ? "Memeriksa rekening…" :
    bankFailed ? "Status belum tersedia" :
    bankData?.status === "VERIFIED"
      ? "Terverifikasi"
      : bankData?.status === "PENDING"
        ? "Menunggu verifikasi"
        : bankData?.status === "REJECTED" || bankData?.status === "BLOCKED"
          ? "Perlu perbaikan"
          : "Belum diatur";

  const handleDeleteAccount = () => {
    haptics.medium();
    Alert.alert(
      "Hapus Akun Praktisi?",
      "Permintaan penghapusan akun dijadwalkan selama 30 hari sesuai kebijakan privasi SeraPhany sebelum permanen.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus Akun",
          style: "destructive",
          onPress: async () => {
            try {
              await authService.deleteMyAccount();
              haptics.success();
              Alert.alert("Penghapusan Dijadwalkan", "Permintaan penghapusan akun Anda sudah diterima.");
              await signOut().catch(() => {});
              router.replace(ROUTES.AUTH.LOGIN);
            } catch (err: unknown) {
              haptics.error();
              Alert.alert(
                "Gagal Menghapus Akun",
                actionErrorMessage(err, "Permintaan penghapusan akun tidak dapat diproses saat ini."),
              );
            }
          },
        },
      ],
    );
  };

  const handleSignOut = async () => {
    haptics.medium();
    try {
      await signOut();
    } finally {
      router.replace(ROUTES.AUTH.LOGIN);
    }
  };

  const handleHelpAction = () => {
    haptics.selection();
    Alert.alert(
      "Pusat Bantuan Praktisi",
      "Untuk bantuan operasional, eskalasi medis darurat, atau pertanyaan kemitraan, hubungi tim dukungan SeraPhany di support@seraphany.id atau WhatsApp Priority Hotline.",
    );
  };

  return {
    router,
    activeView,
    setActiveView,
    profile,
    refetchProfile,
    setAppRole,
    queryClient,
    changeAvailabilityMutation,
    selectedDay,
    setSelectedDay,
    scheduleQuery,
    weeklySchedules,
    savingWeek,
    fullName,
    title,
    avatarUrl,
    handleVerifyCredentials,
    scheduleAppointments,
    bankStatusText,
    handleDeleteAccount,
    handleSignOut,
    handleHelpAction,
  };
}
