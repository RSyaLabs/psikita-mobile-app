import React, { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Alert, Pressable, Text, View } from "react-native";
import {
  NewCaseListView,
  CaseSummaryView,
  CaseAcceptedView,
  OfferExpiredView,
  CaseTakenView,
  MyCasesListView,
  MatchingOfferItem,
  type MyCaseItem,
} from "@/components/practitioner/war-room";
import { PractitionerTabBar } from "@/components/navigation";
import {
  useMatchingOffers,
  useMatchingRequestBrief,
  usePractitionerProfile,
  useWarRoomRealtimeSync,
  useClaimMatching,
  useConsultations,
  usePatientsMap,
} from "@/hooks/useApiQueries";
import { ROUTES } from "@/constants/routes";
import { safeNavigateBack } from "@/utils/navigation";
import { haptics } from "@/utils/haptics";

export type WarRoomView =
  | "offers"
  | "summary"
  | "accepted"
  | "expired"
  | "taken"
  | "my-cases";

const SIMULATED_WAR_ROOM_OFFERS: MatchingOfferItem[] = [
  {
    id: "sim-offer-1",
    urgency: "Mendesak",
    remainingTime: "02:45",
    chiefComplaint: "Kecemasan berlebih & gangguan tidur 2 minggu terakhir",
    functionalImpact: "Sulit fokus bekerja dan sering terbangun tengah malam (Simulasi).",
    waitingMinutes: 4,
    requiredCompetency: "Psikolog Klinis Dewasa",
    serviceFormat: "Chat & Video Konsultasi (60 mnt)",
  },
  {
    id: "sim-offer-2",
    urgency: "Sedang",
    remainingTime: "04:10",
    chiefComplaint: "Burnout akademik dan kelelahan emosional",
    functionalImpact: "Penurunan motivasi harian serta mudah tersinggung (Simulasi).",
    waitingMinutes: 7,
    requiredCompetency: "Psikolog Klinis",
    serviceFormat: "Chat & Video Konsultasi (60 mnt)",
  },
];

export default function WarRoomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: WarRoomView; offerId?: string; caseId?: string; guest?: string }>();
  const isGuest = params.guest === "true";
  const [useSimulation, setUseSimulation] = useState(false);
  const isSimulatedWarRoom = isGuest || useSimulation;
  const [view, setView] = useState<WarRoomView>(params.view || "offers");
  const [selectedOffer, setSelectedOffer] = useState<MatchingOfferItem | null>(null);
  const [acceptedConsultationId, setAcceptedConsultationId] = useState<string | undefined>(undefined);
  const [acceptedPatientId, setAcceptedPatientId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (params.view) {
      setView(params.view);
    }
  }, [params.view]);

  const { data: practitionerProfile, isFetched: isPractitionerFetched } =
    usePractitionerProfile();
  const offersQuery = useMatchingOffers({
    enabled:
      !isGuest && practitionerProfile?.verificationStatus === "VERIFIED",
  });
  useWarRoomRealtimeSync({ enabled: !isGuest });
  const selectedBriefQuery = useMatchingRequestBrief(
    !isGuest ? selectedOffer?.id : undefined,
  );
  const consultationsQuery = useConsultations();
  const claimMutation = useClaimMatching();
  const { getPatientName } = usePatientsMap(
    [
      ...(consultationsQuery.data ?? []).map((c) => c.patientId),
      acceptedPatientId,
    ],
  );

  const mappedCases: MyCaseItem[] = React.useMemo(() => {
    const list = consultationsQuery.data ?? [];
    return list.map((c) => {
      const patientLabel = getPatientName(c.patientId, c.patientName);
      const rs = c.resultStatus?.trim().toUpperCase();
      const isPendingResult =
        c.status === "FINISHED" &&
        rs !== "SUBMITTED" &&
        rs !== "RESULT_SUBMITTED" &&
        (rs === "PENDING_RESULT" || rs === "PENDING" || (!c.note && !c.patientFacingAdvice));
      if (c.status === "ACTIVE" || c.status === "WAITING") {
        return {
          id: c.id,
          patientName: patientLabel,
          complaint: c.durationMinutes ? `Sesi ${c.durationMinutes} menit` : "Konsultasi Klinis",
          statusText: c.status === "ACTIVE" ? "Sedang berlangsung" : "Siap dimulai",
          actionText: "Masuk Sesi ›",
          actionType: "session",
          category: "aktif",
        };
      }
      if (isPendingResult) {
        return {
          id: c.id,
          patientName: patientLabel,
          complaint: "Ringkasan sesi",
          statusText: "Menunggu hasil dikirim",
          actionText: "Isi Hasil ›",
          actionType: "fill",
          category: "aktif",
        };
      }
      return {
        id: c.id,
        patientName: patientLabel,
        complaint: "Konsultasi selesai",
        statusText: c.status === "CANCELLED" ? "Dibatalkan" : "Hasil terkirim",
        actionText: "Lihat ›",
        actionType: "view",
        category: "selesai",
      };
    });
  }, [consultationsQuery.data, getPatientName]);

  // Map server offers to MatchingOfferItem if available
  const mappedOffers: MatchingOfferItem[] | undefined =
    useSimulation
      ? SIMULATED_WAR_ROOM_OFFERS
      : offersQuery.data && offersQuery.data.length > 0
        ? offersQuery.data.map((item, idx) => {
            const acuity = item.brief?.acuity?.toLowerCase() || "mild";
            const isUrgent = acuity === "critical" || acuity === "severe";
            const isModerate = acuity === "moderate";
            return {
              id: item.matchingRequestId || `srv-${idx}`,
              urgency: (isUrgent ? "Mendesak" : isModerate ? "Sedang" : "Terjadwal") as "Mendesak" | "Sedang" | "Terjadwal",
              remainingTime: (() => {
                if (!item.deadlineAt) return "02:10";
                const d = new Date(item.deadlineAt);
                return Number.isNaN(d.getTime())
                  ? "02:10"
                  : d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
              })(),
              chiefComplaint: item.brief?.chiefComplaint || "Konsultasi Klinis",
              functionalImpact: item.brief?.summaryText || "Membutuhkan asesmen dan pendampingan psikologis.",
              waitingMinutes: 5,
            };
          })
        : isGuest
          ? undefined
          : [];

  const handleSelectOffer = (offer: MatchingOfferItem) => {
    setSelectedOffer(offer);
    setView("summary");
  };

  const handleAcceptCase = () => {
    haptics.medium();
    if (isSimulatedWarRoom || selectedOffer?.id?.startsWith("sim-")) {
      setAcceptedConsultationId("sim-consultation-raka");
      setView("accepted");
      return;
    }

    if (
      !selectedOffer?.id ||
      selectedOffer.id.startsWith("off-") ||
      selectedOffer.id.startsWith("srv-")
    ) {
      haptics.error();
      Alert.alert("Kasus Tidak Valid", "Pilih penawaran kasus aktif dari antrean server.");
      setView("offers");
      return;
    }

    claimMutation.mutate(selectedOffer.id, {
      onSuccess: async (res) => {
        haptics.success();
        let resolvedId =
          res?.consultationId || res?.activeConsultation?.consultationId;
        let resolvedPatientId = res?.activeConsultation?.patientId;
        if (!resolvedId || !resolvedPatientId) {
          const refreshed = await consultationsQuery.refetch().catch(() => null);
          const candidate =
            refreshed?.data?.find((c) => c.id === resolvedId) ??
            refreshed?.data?.find(
              (c) => c.warRoomMatchingRequestId === selectedOffer.id,
            );
          resolvedId = resolvedId || candidate?.id;
          resolvedPatientId = resolvedPatientId || candidate?.patientId;
        }
        setAcceptedConsultationId(resolvedId);
        setAcceptedPatientId(resolvedPatientId);
        setView("accepted");
      },
      onError: (err: any) => {
        haptics.error();
        if (err?.message?.toLowerCase().includes("expired")) {
          setView("expired");
        } else {
          setView("taken");
        }
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "bottom"]}>
      {view === "offers" && (
        <>
          {!isGuest &&
            isPractitionerFetched &&
            (!practitionerProfile?.id ||
              practitionerProfile.verificationStatus !== "VERIFIED") && (
              <View className="mx-5 mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 gap-2">
                <Text className="text-sm font-bold text-amber-900">
                  {!practitionerProfile?.id
                    ? "Profil Mitra Praktisi Belum Lengkap"
                    : practitionerProfile.verificationStatus === "REJECTED"
                      ? "Pengajuan Mitra Perlu Perbaikan"
                      : "Menunggu Verifikasi Mitra Admin"}
                </Text>
                <Text className="text-sm text-amber-800 leading-snug">
                  {!practitionerProfile?.id
                    ? "Penawaran kasus baru aktif setelah verifikasi e-KTP Didit dan data STR/SIP selesai dikirim."
                    : practitionerProfile.verificationStatus === "REJECTED"
                      ? "Perbarui dokumen & data kredensial Anda di menu Profil terlebih dahulu."
                      : "Penawaran kasus akan muncul otomatis setelah verifikasi mitra disetujui."}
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
                      ? "Lengkapi Data & Didit"
                      : "Cek Status & Profil"}
                  </Text>
                </Pressable>
              </View>
            )}
          <NewCaseListView
            offers={mappedOffers}
            onBack={() => router.replace(ROUTES.PRACTITIONER.DASHBOARD)}
            onSelectOffer={handleSelectOffer}
          />
          {!isGuest && (
            <View className="px-6 pb-4">
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: useSimulation }}
                accessibilityLabel="Simulasi Penawaran Kasus"
                onPress={() => {
                  haptics.selection();
                  setUseSimulation((prev) => !prev);
                }}
                className={`rounded-xl border p-3 flex-row items-center justify-between ${
                  useSimulation
                    ? "border-[#4A3B6B] bg-[#4A3B6B]/10"
                    : "border-dashed border-[#777777] bg-white"
                }`}
              >
                <View className="flex-1 pr-3">
                  <Text className="text-sm font-bold text-[#222222]">
                    Mode Simulasi War Room
                  </Text>
                  <Text className="text-sm text-[#555555]">
                    {useSimulation
                      ? "Aktif: tampilkan penawaran pasien simulasi"
                      : "Tampilkan contoh kasus masuk jika antrean server kosong"}
                  </Text>
                </View>
                <View
                  className={`px-3 py-1 rounded-full ${
                    useSimulation ? "bg-[#4A3B6B]" : "bg-stone-200"
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      useSimulation ? "text-white" : "text-[#222222]"
                    }`}
                  >
                    {useSimulation ? "Aktif" : "Simulasi"}
                  </Text>
                </View>
              </Pressable>
            </View>
          )}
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
            isSimulatedWarRoom
              ? "Raka Pratama (Simulasi)"
              : acceptedPatientId
                ? getPatientName(acceptedPatientId)
                : "Pasien Terkonfirmasi"
          }
          isPaid={Boolean(acceptedConsultationId)}
          onViewPatientContext={() => {
            router.push({
              pathname: ROUTES.PRACTITIONER.CHAT,
              params: {
                view: "context",
                ...(acceptedConsultationId ? { consultationId: acceptedConsultationId } : {}),
                ...(isSimulatedWarRoom ? { guest: "true" } : {}),
              },
            } as any);
          }}
          onEnterSession={() =>
            router.push({
              pathname: ROUTES.PRACTITIONER.CHAT,
              params: {
                ...(acceptedConsultationId ? { consultationId: acceptedConsultationId } : {}),
                ...(isSimulatedWarRoom ? { guest: "true" } : {}),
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
