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
    profileQuery, offersQuery, canReceiveOffers,
    selectedBriefQuery,
    accepted,
    readyToJoin,
    claimMutation,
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
      {view === "offers" && (
        <>
          {profileQuery.isError ? (
            <ErrorState fullScreen label="Profil belum bisa dimuat" onRetry={() => void profileQuery.refetch()} />
          ) : profileQuery.isPending ? (
            <LoadingState fullScreen label="Memeriksa status praktisi" />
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
                      ? "Perbarui dokumen & data kredensial Anda di menu Profil terlebih dahulu."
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
                  className="self-start px-3 py-1.5 rounded-lg bg-[#222222]"
                >
                  <Text className="text-sm font-semibold text-white">
                    {!practitionerProfile?.id
                      ? "Lengkapi Data & e-KTP"
                      : "Cek Status & Profil"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : offersQuery.isError ? (
            <ErrorState fullScreen label="Penawaran kasus belum bisa dimuat" onRetry={() => void offersQuery.refetch()} />
          ) : offersQuery.isPending ? (
            <LoadingState fullScreen label="Memuat penawaran kasus" />
          ) : (
          <NewCaseListView
            offers={mappedOffers}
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
                  chiefComplaint:
                    selectedBriefQuery.data?.brief?.chiefComplaint ||
                    selectedBriefQuery.data?.brief?.summaryText ||
                    selectedOffer.chiefComplaint,
                }
              : undefined
          }
          isClaiming={claimMutation.isPending}
          onBack={() => setView("offers")}
          onAcceptCase={handleAcceptCase}
        />
      )}

      {view === "accepted" && (
        <CaseAcceptedView
          patientName={
            acceptedPatientId
                ? getPatientName(acceptedPatientId, acceptedName)
                : "Pasien Terkonfirmasi"
          }
          isPaid={readyToJoin}
          canCheckAccess={accepted.data?.status === "WAITING" && accepted.data.hasSessionEntitlement == null}
          onViewPatientContext={() => {
            if (!readyToJoin) {
              haptics.light();
              Alert.alert(
                "Menunggu Konfirmasi Pembayaran",
                "Konteks ruang konsultasi akan tersedia setelah pasien menyelesaikan pembayaran.",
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

      {view === "my-cases" && (
        <>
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
          <PractitionerTabBar activeTab="kasus" />
        </>
      )}
    </SafeAreaView>
  );
}
