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
import { ApiError } from "@/api/client";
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
    functionalImpact: "Sulit fokus bekerja dan sering terbangun tengah malam.",
    waitingMinutes: 4,
    requiredCompetency: "Psikolog Klinis Dewasa",
    serviceFormat: "Chat & Video Konsultasi (60 mnt)",
  },
  {
    id: "sim-offer-2",
    urgency: "Sedang",
    remainingTime: "04:10",
    chiefComplaint: "Burnout akademik dan kelelahan emosional",
    functionalImpact: "Penurunan motivasi harian serta mudah tersinggung.",
    waitingMinutes: 7,
    requiredCompetency: "Psikolog Klinis",
    serviceFormat: "Chat & Video Konsultasi (60 mnt)",
  },
];

export default function WarRoomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: WarRoomView; offerId?: string; caseId?: string; guest?: string }>();
  const isGuest = params.guest === "true";
  const isSimulatedWarRoom = isGuest;
  const [view, setView] = useState<WarRoomView>(params.view || "offers");
  const [selectedOffer, setSelectedOffer] = useState<MatchingOfferItem | null>(null);
  const [acceptedConsultationId, setAcceptedConsultationId] = useState<string | undefined>(undefined);
  const [acceptedPatientId, setAcceptedPatientId] = useState<string | undefined>(undefined);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (params.view) {
      setView(params.view);
    } else if (params.caseId) {
      setView("my-cases");
    }
  }, [params.caseId, params.view]);

  useEffect(() => {
    if (isGuest || view !== "offers") return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isGuest, view]);

  const { data: practitionerProfile, isFetched: isPractitionerFetched } =
    usePractitionerProfile({ enabled: !isGuest });
  const offersQuery = useMatchingOffers({
    enabled:
      !isGuest && practitionerProfile?.verificationStatus === "VERIFIED",
  });
  useWarRoomRealtimeSync({ enabled: !isGuest });
  const selectedBriefQuery = useMatchingRequestBrief(
    !isGuest ? selectedOffer?.id : undefined,
  );
  const consultationsQuery = useConsultations({ enabled: !isGuest });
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
    isSimulatedWarRoom
      ? SIMULATED_WAR_ROOM_OFFERS
      : offersQuery.data && offersQuery.data.length > 0
        ? offersQuery.data.map((item, idx) => {
            const acuity = item.brief?.acuity?.toLowerCase() || "mild";
            const isUrgent = acuity === "critical" || acuity === "severe";
            const isModerate = acuity === "moderate";
            const remainingTimeLabel = (() => {
              if (!item.deadlineAt) return "02:10";
              const deadlineMs = Date.parse(item.deadlineAt);
              if (!Number.isFinite(deadlineMs)) return "02:10";
              const remSec = Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
              const mins = Math.floor(remSec / 60);
              const secs = remSec % 60;
              return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
            })();
            const waitingMin = (() => {
              if (!item.deadlineAt) return 5;
              const deadlineMs = Date.parse(item.deadlineAt);
              if (!Number.isFinite(deadlineMs)) return 5;
              const remainingMin = Math.max(0, Math.ceil((deadlineMs - nowMs) / 60000));
              return Math.max(1, 15 - remainingMin);
            })();
            return {
              id: item.matchingRequestId || `srv-${idx}`,
              urgency: (isUrgent ? "Mendesak" : isModerate ? "Sedang" : "Terjadwal") as "Mendesak" | "Sedang" | "Terjadwal",
              remainingTime: remainingTimeLabel,
              chiefComplaint: item.brief?.chiefComplaint || "Konsultasi Klinis",
              functionalImpact: item.brief?.summaryText || "Membutuhkan asesmen dan pendampingan psikologis.",
              waitingMinutes: waitingMin,
            };
          })
        : isGuest
          ? undefined
          : [];

  useEffect(() => {
    if (!params.offerId || !mappedOffers?.length) return;
    const matched = mappedOffers.find((o) => o.id === params.offerId);
    if (matched) {
      setSelectedOffer(matched);
      setView("summary");
    }
  }, [mappedOffers, params.offerId]);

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
      Alert.alert("Kasus Tidak Valid", "Pilih penawaran kasus aktif yang tersedia.");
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
      onError: (err: unknown) => {
        haptics.error();
        const rawText =
          err instanceof ApiError
            ? `${err.message} ${err.error ?? ""}`.toLowerCase()
            : err instanceof Error
              ? err.message.toLowerCase()
              : "";
        if (
          rawText.includes("expired") ||
          rawText.includes("kedaluwarsa") ||
          (err instanceof ApiError && err.statusCode === 410)
        ) {
          setView("expired");
        } else if (
          (err instanceof ApiError && err.statusCode === 409) ||
          rawText.includes("taken") ||
          rawText.includes("claimed") ||
          rawText.includes("sudah diambil")
        ) {
          setView("taken");
        } else {
          Alert.alert(
            "Gagal Mengklaim Kasus",
            err instanceof ApiError
              ? err.message
              : "Terjadi kendala koneksi saat menerima kasus. Silakan coba lagi.",
          );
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
                    ? "Penawaran kasus baru aktif setelah verifikasi e-KTP dan data STR/SIP selesai dikirim."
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
                      ? "Lengkapi Data & e-KTP"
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
              ? "Raka Pratama"
              : acceptedPatientId
                ? getPatientName(acceptedPatientId)
                : "Pasien Terkonfirmasi"
          }
          isPaid={Boolean(acceptedConsultationId)}
          onViewPatientContext={() => {
            if (!isSimulatedWarRoom && !acceptedConsultationId) {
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
