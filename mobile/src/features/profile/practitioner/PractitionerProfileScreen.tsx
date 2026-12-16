import { canManageAvailability } from "./availabilityAccess";
import { useCallback } from "react";
import { actionErrorMessage } from "@/utils/action-error-message";
import { Alert, BackHandler } from "react-native";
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
    scheduleAppointments,
    bankStatusText,
    handleDeleteAccount,
    handleSignOut,
    handleHelpAction,
  } = usePractitionerAccount();
  const canEdit = canManageAvailability(profile);
  const activeView = !canEdit && (requestedView === "ubah-jam" || requestedView === "ketersediaan")
    ? "account-hub" : requestedView;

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
          psychiatrist={profile?.type === "PSYCHIATRIST"}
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
            canEditAvailability={canEdit}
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
