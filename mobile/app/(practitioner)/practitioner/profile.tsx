import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  DailyAvailabilityView,
  WeeklyScheduleView,
  EditScheduleHoursView,
  PractitionerAccountHubView,
  ProfessionalProfileView,
  PractitionerSettingsView,
  type DaySchedule,
} from "@/components/practitioner/profile";
import { ChangePhotoModal } from "@/components/modals";
import { PractitionerTabBar } from "@/components/navigation";
import { ROUTES } from "@/constants";
import { haptics } from "@/utils/haptics";
import { authService } from "@/api/auth.service";
import { practitionerService } from "@/api/practitioner.service";
import { ApiError } from "@/api/client";
import {
  usePractitionerProfile,
  useChangeAvailability,
  usePractitionerCompetencyProfile,
  useUpdatePractitionerCompetencyProfile,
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

const DAY_NUMBER_TO_NAME: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

const DAY_NAME_TO_NUMBER: Record<string, number> = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
  Minggu: 7,
};

export default function PractitionerProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string; day?: string; guest?: string }>();
  const isGuest = params.guest === "true";
  const [activeView, setActiveView] = useState<ProfileActiveView>(
    (params.view as ProfileActiveView) || "account-hub",
  );
  const { data: profile, refetch: refetchProfile } = usePractitionerProfile({
    enabled: !isGuest,
  });
  const { data: competencyData } = usePractitionerCompetencyProfile(
    !isGuest && activeView === "profil-profesional" ? profile?.id : undefined,
  );
  const updateCompetencyMutation = useUpdatePractitionerCompetencyProfile();
  const { data: avatarData } = useMyAvatar({ enabled: !isGuest });
  const { data: consultations } = useConsultations({ enabled: !isGuest });
  const { getPatientName } = usePatientsMap(
    (consultations ?? []).map((c) => c.patientId),
  );
  const { data: bankData } = usePayoutBankAccountQuery({ enabled: !isGuest });
  const { user, signOut, setAppRole } = useAuth();
  const queryClient = useQueryClient();
  const changeAvailabilityMutation = useChangeAvailability();
  const startPractitionerVerification = useStartPractitionerVerification();

  const [selectedDay, setSelectedDay] = useState<string>(
    params.day || "Senin",
  );
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [weeklySchedules, setWeeklySchedules] = useState<DaySchedule[]>([
    { day: "Senin", hours: "09:00 - 17:00", isActive: true },
    { day: "Selasa", hours: "09:00 - 17:00", isActive: true },
    { day: "Rabu", hours: "09:00 - 17:00", isActive: true },
    { day: "Kamis", hours: "09:00 - 17:00", isActive: true },
    { day: "Jumat", hours: "09:00 - 17:00", isActive: true },
    { day: "Sabtu", hours: "09:00 - 17:00", isActive: false },
    { day: "Minggu", hours: "09:00 - 17:00", isActive: false },
  ]);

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

  useEffect(() => {
    if (isGuest || !user || !profile?.id) return;
    let mounted = true;
    practitionerService
      .getMySchedules(profile.id)
      .then((res) => {
        if (!mounted || !Array.isArray(res?.schedules) || res.schedules.length === 0) {
          return;
        }
        const slotsByDay = new Map<number, { start: string; end: string; isActive: boolean }>();
        for (const item of res.schedules) {
          const prev = slotsByDay.get(item.dayOfWeek);
          if (!prev) {
            slotsByDay.set(item.dayOfWeek, {
              start: item.startTime,
              end: item.endTime,
              isActive: item.isActive,
            });
          } else {
            slotsByDay.set(item.dayOfWeek, {
              start: item.startTime < prev.start ? item.startTime : prev.start,
              end: item.endTime > prev.end ? item.endTime : prev.end,
              isActive: prev.isActive || item.isActive,
            });
          }
        }
        setWeeklySchedules(
          [1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
            const slot = slotsByDay.get(dayNum);
            return {
              day: DAY_NUMBER_TO_NAME[dayNum],
              hours: slot ? `${slot.start} - ${slot.end}` : "09:00 - 17:00",
              isActive: slot ? slot.isActive : dayNum <= 5,
            };
          }),
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isGuest, user, profile?.id]);

  const fullName =
    profile?.fullName || user?.email?.split("@")[0] || "Mitra Praktisi";
  const roleLabel =
    profile?.type === "PSYCHIATRIST" ? "Psikiater Klinis" : "Psikolog Klinis";
  const title =
    profile?.title && profile.title !== fullName ? profile.title : roleLabel;
  const avatarUrl = avatarData?.avatarUrl;

  const persistWeeklySchedules = async (updated: DaySchedule[]) => {
    if (isGuest) {
      setWeeklySchedules(updated);
      Alert.alert("Sukses", "Jadwal berhasil diperbarui.");
      return true;
    }
    try {
      const payload = updated.map((item) => {
        const [rawStart = "09:00", rawEnd = "17:00"] = item.hours.split("-").map((s) => s.trim().replace(".", ":"));
        return {
          type: "WAR_ROOM_DUTY" as const,
          dayOfWeek: DAY_NAME_TO_NUMBER[item.day] || 1,
          startTime: rawStart,
          endTime: rawEnd,
          timezone: "Asia/Jakarta",
          isActive: item.isActive,
        };
      });
      await practitionerService.replaceMyWeeklySchedules(payload);
      setWeeklySchedules(updated);
      return true;
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Menyimpan Jadwal",
        err instanceof ApiError ? err.message : "Gagal memperbarui jadwal. Silakan coba lagi.",
      );
      return false;
    }
  };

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
          Alert.alert("Kendala Verifikasi", err.message);
        },
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal memulai sesi verifikasi kredensial.";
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
    bankData?.status === "VERIFIED"
      ? "Terverifikasi"
      : bankData?.status === "PENDING"
        ? "Menunggu verifikasi"
        : bankData?.status === "REJECTED" || bankData?.status === "BLOCKED"
          ? "Perlu perbaikan"
          : "Belum diatur";

  const handleDeleteAccount = () => {
    haptics.medium();
    if (isGuest) {
      Alert.alert("Mode Preview", "Masuk dengan akun praktisi untuk menghapus akun.");
      return;
    }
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
              const res = await authService.deleteMyAccount();
              haptics.success();
              Alert.alert("Penghapusan Dijadwalkan", res.message);
              await signOut().catch(() => {});
              router.replace(ROUTES.AUTH.LOGIN);
            } catch (err: unknown) {
              haptics.error();
              Alert.alert(
                "Gagal Menghapus Akun",
                err instanceof ApiError
                  ? err.message
                  : "Permintaan penghapusan akun tidak dapat diproses saat ini.",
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

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {activeView === "ketersediaan" && (
        <DailyAvailabilityView
          initialReady={profile?.availabilityStatus === "AVAILABLE"}
          initialSchedules={weeklySchedules}
          onBack={() => setActiveView("account-hub")}
          onEditDay={(day) => {
            setSelectedDay(day);
            setActiveView("ubah-jam");
          }}
          onSave={async (availability) => {
            const ok = await persistWeeklySchedules(availability.schedules);
            if (!ok) return false;
            if (!isGuest && profile?.id) {
              const targetStatus = availability.isReady ? "AVAILABLE" : "INACTIVE";
              if (targetStatus !== profile.availabilityStatus) {
                try {
                  await changeAvailabilityMutation.mutateAsync({
                    practitionerId: profile.id,
                    status: targetStatus,
                  });
                } catch (err: unknown) {
                  Alert.alert(
                    "Jadwal Tersimpan, Status Gagal Diubah",
                    err instanceof ApiError
                      ? err.message
                      : "Status kesiapan belum dapat diperbarui saat ini.",
                  );
                  return false;
                }
              }
            }
            Alert.alert("Sukses", "Jadwal dan kesiapan berhasil disimpan.");
            setActiveView("account-hub");
            return true;
          }}
        />
      )}

      {activeView === "jadwal" && (
        <WeeklyScheduleView
          appointments={scheduleAppointments}
          onBack={() => setActiveView("account-hub")}
          onOpenAvailability={() => setActiveView("ketersediaan")}
          onEnterSession={(sessionId) => {
            router.push({
              pathname: ROUTES.PRACTITIONER.CHAT,
              params: { consultationId: sessionId },
            } as any);
          }}
          onViewCase={(caseId) => {
            router.push({
              pathname: ROUTES.PRACTITIONER.WAR_ROOM,
              params: { offerId: caseId },
            } as any);
          }}
        />
      )}

      {activeView === "ubah-jam" && (() => {
        const currentDaySchedule = weeklySchedules.find((s) => s.day === selectedDay);
        const [startRaw = "09.00", endRaw = "17.00"] = (currentDaySchedule?.hours || "09.00 - 17.00")
          .split("-")
          .map((part) => part.trim().replace(":", "."));
        return (
          <EditScheduleHoursView
            dayName={selectedDay}
            initialActive={currentDaySchedule?.isActive ?? true}
            initialStart={startRaw}
            initialEnd={endRaw}
            onBack={() => setActiveView("ketersediaan")}
            onCancel={() => setActiveView("ketersediaan")}
            onSaveHours={async ({ dayName, startTime, endTime, isActive, applyToAll }) => {
              const normStart = startTime.replace(".", ":");
              const normEnd = endTime.replace(".", ":");
              const isWeekday = (day: string) =>
                day !== "Sabtu" && day !== "Minggu";
              const nextSchedules = weeklySchedules.map((item) =>
                (applyToAll && isWeekday(item.day)) || item.day === dayName
                  ? { ...item, hours: `${normStart} - ${normEnd}`, isActive }
                  : item,
              );
              const ok = await persistWeeklySchedules(nextSchedules);
              if (ok) {
                Alert.alert(
                  "Jam Diperbarui",
                  `Jam praktik hari ${dayName} (${normStart} - ${normEnd}) berhasil disimpan.`,
                );
                setActiveView("ketersediaan");
              }
            }}
          />
        );
      })()}

      {activeView === "profil-profesional" && (
        <ProfessionalProfileView
          initialName={fullName}
          initialBio={
            typeof competencyData?.bio === "string" ? competencyData.bio : ""
          }
          initialSpecialties={
            Array.isArray(competencyData?.specialties)
              ? competencyData.specialties.filter((s: unknown): s is string => typeof s === "string")
              : profile?.specialization
                ? [profile.specialization]
                : []
          }
          strExpiryDate={
            profile?.strNumber
              ? profile.verificationStatus === "VERIFIED"
                ? `Terverifikasi (${profile.strNumber})`
                : `Menunggu tinjauan (${profile.strNumber})`
              : "Belum dilengkapi"
          }
          sipExpiryDate={
            profile?.sippNumber
              ? profile.verificationStatus === "VERIFIED"
                ? `Terverifikasi (${profile.sippNumber})`
                : `Menunggu tinjauan (${profile.sippNumber})`
              : "Belum dilengkapi"
          }
          avatarUrl={avatarUrl}
          onBack={() => setActiveView("account-hub")}
          onCancel={() => setActiveView("account-hub")}
          onVerifyCredentials={handleVerifyCredentials}
          onChangePhoto={() => setShowPhotoModal(true)}
          onSave={async ({ displayName, bio, specialties }) => {
            if (isGuest) {
              Alert.alert("Profil Disimpan", `Profil profesional ${displayName} diperbarui.`);
              setActiveView("account-hub");
              return;
            }
            if (!profile?.id) {
              Alert.alert("Profil Belum Tersedia", "Profil praktisi belum ditemukan.");
              return;
            }
            try {
              await practitionerService.updateProfile(profile.id, {
                fullNameWithTitle: displayName.trim(),
                ...(specialties[0] ? { specialization: specialties[0] } : {}),
              });
              let competencyFailedMsg: string | null = null;
              try {
                await updateCompetencyMutation.mutateAsync({
                  practitionerId: profile.id,
                  dto: {
                    bio: bio.trim(),
                    specialties,
                  },
                });
              } catch (compErr: unknown) {
                competencyFailedMsg =
                  compErr instanceof ApiError
                    ? compErr.message
                    : "Sebagian detail kompetensi belum tersimpan.";
              }
              await refetchProfile();
              haptics.success();
              Alert.alert(
                competencyFailedMsg ? "Profil Tersimpan Sebagian" : "Profil Disimpan",
                competencyFailedMsg
                  ? `Nama profil diperbarui, namun bio/spesialisasi gagal disimpan: ${competencyFailedMsg}`
                  : `Profil profesional ${displayName} berhasil diperbarui.`,
              );
              setActiveView("account-hub");
            } catch (err: unknown) {
              haptics.error();
              Alert.alert(
                "Gagal Menyimpan Profil",
                err instanceof ApiError ? err.message : "Terjadi kendala saat memperbarui profil.",
              );
            }
          }}
        />
      )}

      <ChangePhotoModal
        isOpen={showPhotoModal}
        onClose={() => setShowPhotoModal(false)}
        onSelectCamera={() => {
          Alert.alert(
            "Foto Profil",
            "Gunakan portal web praktisi atau pembaruan kamera perangkat untuk mengganti foto profil.",
          );
        }}
        onSelectGallery={() => {
          Alert.alert(
            "Foto Profil",
            "Pemilihan foto galeri memerlukan izin penyimpanan tambahan.",
          );
        }}
      />

      {activeView === "pengaturan" && (
        <PractitionerSettingsView
          onBack={() => setActiveView("account-hub")}
          onChangeLanguage={() => {
            Alert.alert(
              "Bahasa",
              "Pengaturan bahasa aplikasi saat ini: Bahasa Indonesia.",
            );
          }}
          onChangeSound={() => {
            Alert.alert(
              "Suara Notifikasi",
              "Nada dering notifikasi kasus baru diatur ke nada standar perangkat.",
            );
          }}
          onDeleteAccount={handleDeleteAccount}
        />
      )}

      {activeView === "account-hub" && (
        <>
          <PractitionerAccountHubView
            fullName={fullName}
            title={title}
            avatarUrl={avatarUrl}
            verificationStatus={profile?.verificationStatus}
            strExpiryDate={
              profile?.verificationStatus === "VERIFIED"
                ? "Terverifikasi"
                : profile?.verificationStatus === "PENDING"
                  ? "Menunggu Verifikasi"
                  : profile?.verificationStatus === "REJECTED"
                    ? "Perlu Perbaikan"
                    : "-"
            }
            isReady={profile?.availabilityStatus === "AVAILABLE"}
            bankStatus={bankStatusText}
            onOpenProfessionalProfile={() =>
              setActiveView("profil-profesional")
            }
            onOpenAvailability={() => setActiveView("ketersediaan")}
            onOpenBankAccount={() =>
              router.push(
                `${ROUTES.PRACTITIONER.HISTORY}?view=bank-account`,
              )
            }
            onOpenPayoutHistory={() =>
              router.push(
                `${ROUTES.PRACTITIONER.HISTORY}?view=payout-history`,
              )
            }
            onSwitchToPatientView={() => {
              queryClient.clear();
              setAppRole?.("patient");
              router.replace(ROUTES.PATIENT.DASHBOARD);
            }}
            onOpenSettings={() => setActiveView("pengaturan")}
            onOpenHelp={handleHelpAction}
            onSignOut={handleSignOut}
          />
          <PractitionerTabBar activeTab="akun" />
        </>
      )}
    </SafeAreaView>
  );
}
