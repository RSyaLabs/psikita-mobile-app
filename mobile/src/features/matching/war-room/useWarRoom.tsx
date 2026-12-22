import { caseBrief, competencySummary, offerTimeLeft } from "./caseBrief";
import { useIsFocused } from "@react-navigation/native";
import { allocatedSession, isCurrentClaim } from "@/utils/matching-allocation";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Alert, AppState } from "react-native";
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
type WarRoomView =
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
  // Detail and confirmation require an offer or a claim from this screen.
  const entryView = params.view === "my-cases" || params.caseId ? "my-cases" : "offers";
  const [view, setView] = useState<WarRoomView>(entryView);
  const [selectedOffer, setSelectedOffer] = useState<MatchingOfferItem | null>(null);
  const [acceptedConsultationId, setAcceptedConsultationId] = useState<string | undefined>(undefined);
  const [acceptedPatientId, setAcceptedPatientId] = useState<string | undefined>(undefined);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setView(entryView);
  }, [entryView, params.caseId, params.offerId]);

  useEffect(() => {
    if (!focused || (view !== "offers" && view !== "summary")) return;
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [focused, view]);

  const profileQuery = usePractitionerProfile({ enabled: true });
  const practitionerProfile = profileQuery.data;
  const canReceiveOffers = Boolean(!profileQuery.isError && !profileQuery.isPaused && practitionerProfile?.id &&
    practitionerProfile.verificationStatus === "VERIFIED" &&
    practitionerProfile.availabilityStatus === "AVAILABLE");
  const offersQuery = useMatchingOffers({
    enabled: focused && (view === "offers" || view === "summary") && canReceiveOffers,
  });
  useWarRoomRealtimeSync({ enabled: focused && canReceiveOffers });
  const selectedBriefQuery = useMatchingRequestBrief(
    focused && view === "summary" && canReceiveOffers ? selectedOffer?.id : undefined,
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
        const ready = c.status === "ACTIVE" || c.hasSessionEntitlement === true;
        return {
          id: c.id,
          patientName: patientLabel,
          complaint: c.durationMinutes ? `Sesi ${c.durationMinutes} menit` : "Konsultasi Klinis",
          statusText: c.status === "ACTIVE" ? "Sedang berlangsung" : ready ? "Siap dimulai" : "Menunggu konfirmasi akses",
          actionText: ready ? "Masuk sesi" : "Periksa akses",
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
          actionText: "Isi hasil",
          actionType: "fill",
          category: "aktif",
        };
      }
      return {
        id: c.id,
        patientName: patientLabel,
        complaint: c.status === "CANCELLED" ? "Konsultasi" : "Konsultasi selesai",
        statusText: c.status === "CANCELLED" ? "Dibatalkan" :
          isConsultationResultSubmitted(c) ? "Hasil terkirim" : "Periksa status hasil",
        actionText: "Lihat",
        actionType: "view",
        category: "selesai",
      };
    });
  }, [consultationsQuery.data, getPatientName]);

  // Core selects candidates and rechecks credentials, workload and scope at claim time.
  const mappedOffers: MatchingOfferItem[] = (offersQuery.data ?? [])
    .filter(item => canReceiveOffers && item.clinicalRequirements.practitionerType === practitionerProfile?.type)
    .map(item => ({
      id: item.matchingRequestId,
      remainingTime: offerTimeLeft(item.deadlineAt, nowMs),
      deadlineAt: item.deadlineAt,
      requiredCompetency: competencySummary(item.clinicalRequirements),
      ...caseBrief(item.brief),
    }));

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

  const currentOffer = mappedOffers.find(offer => offer.id === selectedOffer?.id);
  const expired = currentOffer?.remainingTime === "00:00";
  const { refetch: refreshOffers } = offersQuery;
  useEffect(() => {
    if (view !== "summary" || !focused || !canReceiveOffers) return;
    if (expired) void refreshOffers();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") {
        setNowMs(Date.now());
        void refreshOffers();
      }
    });
    return () => listener.remove();
  }, [view, focused, canReceiveOffers, expired, refreshOffers]);

  const claimBlocked = !canReceiveOffers || !currentOffer || expired ||
    offersQuery.isError || offersQuery.isFetching || offersQuery.isPaused;
  const claiming = React.useRef(false);
  const handleAcceptCase = () => {
    if (claiming.current || claimMutation.isPending || claimBlocked) return;
    if (offerTimeLeft(currentOffer?.deadlineAt, Date.now()) === "00:00") {
      setNowMs(Date.now());
      return;
    }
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
        if (err instanceof ApiError && err.error === "PRACTITIONER_NOT_ELIGIBLE") {
          setSelectedOffer(null);
          setView("offers");
          void refreshOffers();
          void profileQuery.refetch();
          Alert.alert("Kasus tidak dapat diterima", "Anda belum memenuhi persyaratan kasus ini. Periksa profil praktik atau pilih penawaran lain.");
          return;
        }
        if (err instanceof ApiError && err.error === "PENDING_SESSION_RESULT") {
          setSelectedOffer(null);
          setView("my-cases");
          Alert.alert("Lengkapi hasil sesi", "Kirim hasil sesi sebelumnya sebelum menerima kasus baru.");
          return;
        }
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
          rawText.includes("taken") ||
          rawText.includes("claimed") ||
          rawText.includes("sudah diambil")
        ) {
          setView("taken");
        } else {
          Alert.alert(
            "Kasus belum dapat dikonfirmasi",
            actionErrorMessage(err, "Periksa daftar kasus Anda sebelum mencoba lagi."),
          );
        }
      },
    });
  };

  return {
    router,
    view,
    setView,
    claimBlocked,
    selectedOffer: selectedOffer && {
      ...(currentOffer ?? selectedOffer),
      remainingTime: currentOffer?.remainingTime ?? "—",
    },
    acceptedConsultationId,
    acceptedName,
    acceptedPatientId,
    practitionerProfile,
    profileQuery, offersQuery, consultationsQuery, canReceiveOffers,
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
