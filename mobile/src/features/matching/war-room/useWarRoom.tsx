import { useIsFocused } from "@react-navigation/native";
import { allocatedSession, isCurrentClaim } from "@/utils/matching-allocation";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Alert } from "react-native";
import { MatchingOfferItem, type MyCaseItem } from "@/components/practitioner/war-room";
import {
  useMatchingOffers,
  useMatchingRequestBrief,
  usePractitionerProfile,
  useWarRoomRealtimeSync,
  useClaimMatching,
  useConsultations,
  useConsultation,
  usePatientsMap,
} from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { isConsultationPendingResult, isConsultationResultSubmitted } from "@/utils/practitioner-session";
export type WarRoomView =
  | "offers"
  | "summary"
  | "accepted"
  | "expired"
  | "taken"
  | "my-cases";

export function useWarRoom() {
  const router = useRouter();
  const focused = useIsFocused();
  const params = useLocalSearchParams<{ view?: WarRoomView; offerId?: string; caseId?: string }>();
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
    if (!focused || view !== "offers") return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [focused, view]);

  const profileQuery = usePractitionerProfile({ enabled: true });
  const practitionerProfile = profileQuery.data;
  const canReceiveOffers = Boolean(practitionerProfile?.id &&
    practitionerProfile.verificationStatus === "VERIFIED" &&
    practitionerProfile.availabilityStatus === "AVAILABLE");
  const offersQuery = useMatchingOffers({
    enabled: focused && view === "offers" && canReceiveOffers,
  });
  useWarRoomRealtimeSync({ enabled: focused && canReceiveOffers });
  const selectedBriefQuery = useMatchingRequestBrief(
    selectedOffer?.id,
  );
  const consultationsQuery = useConsultations({ enabled: practitionerProfile?.verificationStatus === "VERIFIED" });
  const accepted = useConsultation(
    view === "accepted" ? acceptedConsultationId ?? "" : "", true,
  );
  const readyToJoin = Boolean(
    accepted.data && accepted.data.id === acceptedConsultationId &&
    (accepted.data.status === "ACTIVE" ||
      (accepted.data.status === "WAITING" && accepted.data.hasSessionEntitlement)),
  );
  const claimMutation = useClaimMatching();
  const cases = consultationsQuery.data ?? [];
  const acceptedName = cases.find(c =>
    c.id === acceptedConsultationId && c.patientId === acceptedPatientId,
  )?.patientName?.trim();
  const { getPatientName } = usePatientsMap([
    ...cases.filter(c => !c.patientName?.trim()).map(c => c.patientId),
    acceptedName ? undefined : acceptedPatientId,
  ]);

  const mappedCases: MyCaseItem[] = React.useMemo(() => {
    const list = consultationsQuery.data ?? [];
    return list.map((c) => {
      const patientLabel = getPatientName(c.patientId, c.patientName);
      const isPendingResult = isConsultationPendingResult(c);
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
        statusText: c.status === "CANCELLED" ? "Dibatalkan" :
          isConsultationResultSubmitted(c) ? "Hasil terkirim" : "Periksa status hasil",
        actionText: "Lihat ›",
        actionType: "view",
        category: "selesai",
      };
    });
  }, [consultationsQuery.data, getPatientName]);

  // Map server offers to MatchingOfferItem if available
  const mappedOffers: MatchingOfferItem[] | undefined =
    offersQuery.data && offersQuery.data.length > 0
        ? offersQuery.data.filter(item => Boolean(item.matchingRequestId)).map(item => {
            const acuity = item.brief?.acuity?.toLowerCase() || "mild";
            const isUrgent = acuity === "critical" || acuity === "severe";
            const isModerate = acuity === "moderate";
            const remainingTimeLabel = (() => {
              if (!item.deadlineAt) return "—";
              const deadlineMs = Date.parse(item.deadlineAt);
              if (!Number.isFinite(deadlineMs)) return "—";
              const remSec = Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
              const mins = Math.floor(remSec / 60);
              const secs = remSec % 60;
              return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
            })();
            return {
              id: item.matchingRequestId!,
              urgency: (isUrgent ? "Mendesak" : isModerate ? "Sedang" : "Terjadwal") as "Mendesak" | "Sedang" | "Terjadwal",
              remainingTime: remainingTimeLabel,
              chiefComplaint: item.brief?.chiefComplaint || "Konsultasi Klinis",
              functionalImpact: item.brief?.summaryText || "Ringkasan belum tersedia.",
            };
          })
          : [];

  const openedOffer = React.useRef<string>();
  useEffect(() => {
    if (!params.offerId || openedOffer.current === params.offerId || !mappedOffers?.length) return;
    const matched = mappedOffers.find((o) => o.id === params.offerId);
    if (matched) {
      openedOffer.current = params.offerId;
      setSelectedOffer(matched);
      setView("summary");
    }
  }, [mappedOffers, params.offerId]);

  const handleSelectOffer = (offer: MatchingOfferItem) => {
    setSelectedOffer(offer);
    setView("summary");
  };

  const claiming = React.useRef(false);
  const handleAcceptCase = () => {
    if (claiming.current || claimMutation.isPending) return;
    haptics.medium();
    if (
      !selectedOffer?.id ||
      !offersQuery.data?.some(offer => offer.matchingRequestId === selectedOffer.id)
    ) {
      haptics.error();
      Alert.alert("Kasus Tidak Valid", "Pilih penawaran kasus aktif yang tersedia.");
      setView("offers");
      return;
    }

    claiming.current = true;
    claimMutation.mutate(selectedOffer.id, {
      onSettled: () => { claiming.current = false; },
      onSuccess: async (res) => {
        if (!res || !isCurrentClaim(res, selectedOffer.id)) {
          setView("my-cases");
          void consultationsQuery.refetch();
          return;
        }
        let resolvedId = res.activeConsultation?.consultationId;
        let resolvedPatientId = res?.activeConsultation?.patientId;
        if (!resolvedId || !resolvedPatientId) {
          const refreshed = await consultationsQuery.refetch().catch(() => null);
          const candidate = refreshed?.isSuccess
            ? allocatedSession(refreshed.data, selectedOffer.id, res)
            : undefined;
          resolvedId = candidate?.id;
          resolvedPatientId = candidate?.patientId || res.patientId;
        }
        if (!resolvedId) {
          setView("my-cases");
          Alert.alert("Kasus diterima", "Sesi sedang disiapkan. Periksa kembali daftar kasus Anda.");
          return;
        }
        haptics.success();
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
            actionErrorMessage(err, "Terjadi kendala koneksi saat menerima kasus. Silakan coba lagi."),
          );
        }
      },
    });
  };

  return {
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
  };
}
