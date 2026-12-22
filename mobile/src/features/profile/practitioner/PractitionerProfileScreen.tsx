import { useQuery } from "@tanstack/react-query";
import { competencyLabels } from "@/features/matching/war-room/caseBrief";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";
import { canManageAvailability } from "./availabilityAccess";
import { useCallback } from "react";
import { actionErrorMessage } from "@/utils/action-error-message";
import { Alert, BackHandler, Linking } from "react-native";
import { useFocusEffect } from "expo-router";
import { editWeek } from "@/features/practitioner/schedules";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  DailyAvailabilityView,
  WeeklyScheduleView,
  EditScheduleHoursView,
  PractitionerAccountHubView,
  ProfessionalProfileView,
  PractitionerSettingsView,
} from "@/components/practitioner/profile";
import { PractitionerTabBar } from "@/components/navigation";
import { ROUTES } from "@/constants";
import { haptics } from "@/utils/haptics";
import { practitionerService } from "@/api/practitioner.service";
import { usePractitionerAccount } from "./usePractitionerAccount";

export default function PractitionerProfileScreen() {
  const {
    router,
    activeView: requestedView,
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
    scheduleAppointments, sessionsQuery,
    bankStatusText,
    handleDeleteAccount,
    handleSignOut,
    handleHelpAction,
  } = usePractitionerAccount();
  const canEdit = canManageAvailability(profile);
  const activeView = !canEdit && (requestedView === "jadwal" || requestedView === "ubah-jam" || requestedView === "ketersediaan")
    ? "account-hub" : requestedView;

  const enabled = activeView === "profil-profesional" && Boolean(profile?.id);
  const credentials = useQuery({
    queryKey: ["my-credentials", profile?.id], enabled, retry: false,
    queryFn: ({ signal }) => practitionerService.getMyCredentials(profile!.id, signal),
  });
  const competency = useQuery({
    queryKey: ["competency-profile", profile?.id], enabled, retry: false,
    queryFn: ({ signal }) => practitionerService.getCompetencyProfile(profile!.id, signal),
  });
  const verified = competency.isError ? undefined : competency.data;
  const skills = [
    ...[...(verified?.verifiedConditionsTreated ?? []), ...(verified?.verifiedApproaches ?? [])]
      .map(code => competencyLabels[code] ?? code.replace(/_/g, " ")),
    ...(verified?.canHandleCrisis && verified.crisisCapabilityVerifiedAt ? ["Penanganan krisis"] : []),
  ];
  const licenses = credentials.isError ? undefined : credentials.data;
  const fallback = credentials.isFetching ? "Memeriksa…" : "Status belum tersedia";

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (activeView === "ubah-jam") {
          setActiveView("ketersediaan");
          return true;
        }
        if (activeView !== "account-hub") {
          setActiveView("account-hub");
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [activeView, setActiveView]),
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {activeView === "ketersediaan" && (
        <DailyAvailabilityView
          initialReady={profile?.availabilityStatus === "AVAILABLE"}
          initialSchedules={scheduleQuery.isSuccess ? weeklySchedules : []}
          loading={scheduleQuery.isFetching}
          retry={scheduleQuery.isError ? () => void scheduleQuery.refetch() : undefined}
          onBack={() => setActiveView("account-hub")}
          onEditDay={(day) => {
            setSelectedDay(day);
            setActiveView("ubah-jam");
          }}
          onSave={async (availability) => {
            if (!canEdit || !profile?.id) return false;
            if (profile?.id) {
              const targetStatus = availability.isReady ? "AVAILABLE" : "INACTIVE";
              if (targetStatus !== profile.availabilityStatus) {
                try {
                  await changeAvailabilityMutation.mutateAsync({
                    practitionerId: profile.id,
                    status: targetStatus,
                  });
                } catch (err: unknown) {
                  Alert.alert(
                    "Status gagal diubah",
                    actionErrorMessage(err, "Status kesiapan belum dapat diperbarui saat ini."),
                  );
                  return false;
                }
              }
            }
            Alert.alert("Sukses", "Status kesiapan berhasil disimpan.");
            setActiveView("account-hub");
            return true;
          }}
        />
      )}

      {activeView === "jadwal" && (
        sessionsQuery.isError ? <ErrorState fullScreen label="Jadwal gagal dimuat" onRetry={() => void sessionsQuery.refetch()} onBack={() => setActiveView("account-hub")} /> :
        sessionsQuery.isPending ? <LoadingState fullScreen label="Memuat jadwal" onBack={() => setActiveView("account-hub")} /> :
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
              params: { view: "my-cases", caseId },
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
            initialActive={currentDaySchedule?.isActive ?? false}
            initialStart={startRaw}
            initialEnd={endRaw}
            onBack={() => setActiveView("ketersediaan")}
            onCancel={() => setActiveView("ketersediaan")}
            onSaveHours={async ({ dayName, startTime, endTime, isActive, applyToAll }) => {
              const normStart = startTime.replace(".", ":");
              const normEnd = endTime.replace(".", ":");
              if (savingWeek.current) return;
              savingWeek.current = true;
              try {
                const latest = await scheduleQuery.refetch();
                if (!latest.isSuccess) throw new Error("Jadwal belum tersedia");
                const payload = editWeek(latest.data.schedules, dayName, normStart, normEnd, isActive, applyToAll);
                await practitionerService.replaceMyWeeklySchedules(payload);
                await scheduleQuery.refetch();
                Alert.alert(
                  "Jam Diperbarui",
                  `Jam praktik hari ${dayName} (${normStart} - ${normEnd}) berhasil disimpan.`,
                );
                setActiveView("ketersediaan");
              } catch {
                Alert.alert("Jadwal belum tersimpan", "Periksa waktu, koneksi, dan kemungkinan adanya beberapa jam praktik pada hari yang sama.");
              } finally {
                savingWeek.current = false;
              }
            }}
          />
        );
      })()}

      {activeView === "profil-profesional" && (
        <ProfessionalProfileView
          key={profile?.id}
          initialName={profile?.title || profile?.fullName}
          rejected={profile?.verificationStatus === "REJECTED"}
          psychiatrist={profile?.type === "PSYCHIATRIST"}
          strExpiryDate={licenses?.STR ?? fallback}
          sipExpiryDate={(profile?.type === "PSYCHIATRIST" ? licenses?.SIP : licenses?.SIPP) ?? fallback}
          skills={skills.join(" · ")}
          onRefresh={() => { void credentials.refetch(); void competency.refetch(); }}
          onVerifyIdentity={profile?.nikVerificationStatus === "NOT_VERIFIED" || profile?.nikVerificationStatus === "RETRYABLE" ? handleVerifyCredentials : undefined}
          avatarUrl={avatarUrl}
          onBack={() => setActiveView("account-hub")}
          onCancel={() => setActiveView("account-hub")}
          onVerifyCredentials={() => {
            const license = profile?.type === "PSYCHIATRIST" ? "STR dan SIP" : "SIPP";
            void Linking.openURL(`mailto:support@seraphany.id?subject=${encodeURIComponent("Perbaikan " + license)}`)
              .catch(() => Alert.alert("Bantuan izin praktik", "Hubungi support@seraphany.id untuk memperbaiki izin dan mengajukan ulang."));
          }}
          onSave={async ({ displayName }) => {
            if (!profile?.id) {
              Alert.alert("Profil belum tersedia", "Muat ulang profil sebelum menyimpan.");
              return;
            }
            try {
              await practitionerService.updateProfile(profile.id, { fullNameWithTitle: displayName });
              await refetchProfile();
              haptics.success();
              setActiveView("account-hub");
            } catch (err: unknown) {
              haptics.error();
              Alert.alert("Profil belum tersimpan", actionErrorMessage(err, "Periksa nama dan coba lagi."));
            }
          }}
        />
      )}

      {activeView === "pengaturan" && (
        <PractitionerSettingsView
          onBack={() => setActiveView("account-hub")}
          onDeleteAccount={handleDeleteAccount}
        />
      )}

      {activeView === "account-hub" && (
        <>
          <PractitionerAccountHubView
            profession={profile?.type}
            fullName={fullName}
            title={title}
            avatarUrl={avatarUrl}
            verificationStatus={profile?.verificationStatus}
            canEditAvailability={canEdit}
            isReady={profile?.availabilityStatus === "AVAILABLE"}
            bankStatus={bankStatusText}
            onOpenProfessionalProfile={async () => {
              if (profile?.id) return setActiveView("profil-profesional");
              const result = await refetchProfile();
              if (!result.data?.id) {
                Alert.alert("Status belum tersedia", "Coba lagi atau hubungi Bantuan.");
              }
            }}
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
