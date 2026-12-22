import { caseBrief } from "./caseBrief";
import { ErrorState, LoadingState } from "@/components/common";
import React, { useCallback } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alert, BackHandler, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  NewCaseListView,
  CaseSummaryView,
  CaseAcceptedView,
  OfferExpiredView,
  CaseTakenView,
  MyCasesListView,
} from "@/components/practitioner/war-room";
import { PractitionerTabBar } from "@/components/navigation";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { useWarRoom } from "./useWarRoom";

export default function WarRoomScreen() {
  const {
    router,
    view,
    setView,
    selectedOffer,
    acceptedConsultationId,
    acceptedName,
    acceptedPatientId,
    practitionerProfile,
    profileQuery, offersQuery, consultationsQuery, canReceiveOffers,
    selectedBriefQuery,
    accepted,
    readyToJoin,
    claimMutation, claimBlocked,
    getPatientName,
    mappedCases,
    mappedOffers,
    handleSelectOffer,
    handleAcceptCase,
  } = useWarRoom();

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (view === "summary" || view === "expired" || view === "taken") {
          setView("offers");
          return true;
        }
        if (view === "accepted") {
          setView("my-cases");
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [setView, view]),
  );

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "bottom"]}>
      {(view === "offers" || view === "my-cases") && (
        <>
          {profileQuery.isError || profileQuery.isPaused ? (
            <ErrorState fullScreen label="Profil belum bisa dimuat" onRetry={() => void profileQuery.refetch()} />
          ) : profileQuery.isPending ? (
            <LoadingState fullScreen label="Memeriksa status praktisi" />
          ) : view === "my-cases" && practitionerProfile?.verificationStatus === "VERIFIED" ? (
            consultationsQuery.isError || consultationsQuery.isPaused ? (
              <ErrorState fullScreen label="Daftar kasus belum bisa dimuat"
                description="Periksa koneksi internet Anda, lalu coba lagi."
                onRetry={() => void consultationsQuery.refetch()} />
            ) : consultationsQuery.isPending ? (
              <LoadingState fullScreen label="Memuat daftar kasus" />
            ) : (
              <MyCasesListView
                cases={mappedCases}
                onOpenSession={(id) =>
                  router.push({
                    pathname: ROUTES.PRACTITIONER.CHAT,
                    params: { consultationId: id },
                  } as any)
                }
                onOpenDiagnosis={(id) =>
                  router.push({
                    pathname: ROUTES.PRACTITIONER.DIAGNOSIS,
                    params: { consultationId: id },
                  } as any)
                }
                onGoToNewOffers={() => setView("offers")}
              />
            )
          ) : !canReceiveOffers ? (
            <View className="flex-1">
              <View className="mx-5 mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 gap-2">
                <Text className="text-sm font-bold text-amber-900">
                  {!practitionerProfile?.id
                    ? "Profil Mitra Praktisi Belum Lengkap"
                    : practitionerProfile.verificationStatus === "REJECTED"
                      ? "Pengajuan Mitra Perlu Perbaikan"
                      : practitionerProfile.verificationStatus !== "VERIFIED"
                        ? "Menunggu verifikasi mitra"
                        : practitionerProfile.availabilityStatus === "SUSPENDED"
                          ? "Akun praktik ditangguhkan"
                          : "Belum menerima kasus"}
                </Text>
                <Text className="text-sm text-amber-800 leading-snug">
                  {!practitionerProfile?.id
                    ? "Penawaran kasus baru aktif setelah verifikasi e-KTP dan data STR/SIP selesai dikirim."
                    : practitionerProfile.verificationStatus === "REJECTED"
                      ? "Buka Akun → Profil profesional. Ketuk izin untuk meminta bantuan perbaikan."
                      : practitionerProfile.verificationStatus !== "VERIFIED"
                        ? "Penawaran kasus tersedia setelah verifikasi disetujui dan status praktik aktif."
                        : practitionerProfile.availabilityStatus === "SUSPENDED"
                          ? "Periksa profil atau hubungi tim dukungan."
                          : "Atur ketersediaan praktik di menu Akun."}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    haptics.selection();
                    router.push(
                      (!practitionerProfile?.id
                        ? ROUTES.PRACTITIONER.REGISTER
                        : ROUTES.PRACTITIONER.PROFILE) as any,
                    );
                  }}
                  className="self-start min-h-[48px] justify-center px-3 py-2 rounded-xl bg-primary"
                >
                  <Text className="text-sm font-semibold text-white">
                    {!practitionerProfile?.id
                      ? "Lengkapi Data & e-KTP"
                      : "Cek Status & Profil"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : offersQuery.isError || offersQuery.isPaused ? (
            <ErrorState fullScreen label="Penawaran kasus belum bisa dimuat" onRetry={() => void offersQuery.refetch()} />
          ) : offersQuery.isPending ? (
            <LoadingState fullScreen label="Memuat penawaran kasus" />
          ) : (
            <NewCaseListView
              offers={mappedOffers}
              onViewCases={() => setView("my-cases")}
              onBack={() => router.replace(ROUTES.PRACTITIONER.DASHBOARD)}
              onSelectOffer={handleSelectOffer}
            />
          )}
          <PractitionerTabBar activeTab="kasus" />
        </>
      )}

      {view === "summary" && (
        <CaseSummaryView
          caseData={
            selectedOffer
              ? {
                  ...selectedOffer,
                  ...caseBrief(selectedBriefQuery.data?.brief, selectedOffer),
                }
              : undefined
          }
          onRetryBrief={selectedBriefQuery.isError || selectedBriefQuery.isPaused
            ? () => void selectedBriefQuery.refetch()
            : undefined}
          claimBlocked={claimBlocked}
          isClaiming={claimMutation.isPending}
          onBack={() => setView("offers")}
          onAcceptCase={handleAcceptCase}
        />
      )}

      {view === "accepted" && (
        accepted.isError || accepted.isPaused ? (
          <ErrorState fullScreen label="Kasus diterima, tetapi akses sesi belum bisa diperiksa"
            onRetry={() => void accepted.refetch()} onBack={() => setView("my-cases")} />
        ) : accepted.isPending ? (
          <LoadingState fullScreen label="Memeriksa akses sesi" onBack={() => setView("my-cases")} />
        ) : (
          <CaseAcceptedView
            patientName={
              acceptedPatientId
                  ? getPatientName(acceptedPatientId, acceptedName)
                  : "Pasien Terkonfirmasi"
            }
            readyToJoin={readyToJoin}
            canCheckAccess={accepted.data?.status === "WAITING" && accepted.data.hasSessionEntitlement == null}
            onViewPatientContext={() => {
              if (!readyToJoin) {
                haptics.light();
                Alert.alert(
                  "Menunggu akses sesi",
                  "Konteks pasien tersedia setelah Anda mendapat akses ke sesi.",
                );
                return;
              }
              router.push({
                pathname: ROUTES.PRACTITIONER.CHAT,
                params: {
                  view: "context",
                  ...(acceptedConsultationId ? { consultationId: acceptedConsultationId } : {}),
                },
              } as any);
            }}
            onEnterSession={() =>
              router.push({
                pathname: ROUTES.PRACTITIONER.CHAT,
                params: {
                  ...(acceptedConsultationId ? { consultationId: acceptedConsultationId } : {}),
                },
              } as any)
            }
            onBackToCases={() => setView("my-cases")}
          />
        )
      )}

      {view === "expired" && (
        <OfferExpiredView
          onViewOtherOffers={() => setView("offers")}
          onBackToDashboard={() => router.replace(ROUTES.PRACTITIONER.DASHBOARD)}
        />
      )}

      {view === "taken" && (
        <CaseTakenView
          onViewOtherOffers={() => setView("offers")}
          onBackToDashboard={() => router.replace(ROUTES.PRACTITIONER.DASHBOARD)}
        />
      )}

    </SafeAreaView>
  );
}
