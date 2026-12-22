import { followUpService } from "@/api/followup.service";
import { useExpiryRefresh } from "@/shared/hooks/useExpiryRefresh";
import { followUpLabel, followUpForSession, sessionRecommendations, selectFollowUp } from "@/features/follow-up/scheduling";
import { PatientDocuments } from "@/features/session-results/PatientDocuments";
import { useIsFocused } from "@react-navigation/native";
import React, { useCallback, useState, useEffect } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Box, Button, ButtonText, Heading, Text as UiText } from "@/components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  SessionCompletedView,
  ConsultationResultView,
} from "@/components/patient/chat";
import { CrisisHelpModal } from "@/components/modals";
import { ROUTES } from "@/constants/routes";
import {
  usePatientResults,
  usePatientConsultations,
  useMyFollowUps,
} from "@/hooks/useApiQueries";
import { haptics } from "@/utils/haptics";
import {
  exitToSafePatientRoute,
  safeNavigateBack,
  useOptionalNavigationRoutes,
} from "@/utils/navigation";

export default function SessionSummaryScreen() {
  const router = useRouter();
  const {
    consultationId: routeConsultationId,
    step: initialStep,
    fromPayment,
  } = useLocalSearchParams<{
    consultationId?: string;
    step?: string;
    fromPayment?: string;
  }>();

  const focused = useIsFocused();
  const targetConsultationId = typeof routeConsultationId === "string" ? routeConsultationId.trim() : "";
  const results = usePatientResults({
    enabled: focused && !!targetConsultationId,
    waitForId: targetConsultationId,
  });
  const resultDetail = results.data?.find(item => item.consultationId === targetConsultationId);
  const isResultReady = Boolean(resultDetail);
  const canViewResult = isResultReady;
  const followUps = useMyFollowUps({ enabled: focused && isResultReady, watchBookings: true });
  const myFollowUps = followUps.data;
  const publishedName = resultDetail?.practitionerName.trim();
  const needsName = !publishedName;
  const { data: myConsultations } = usePatientConsultations({
    enabled: focused && !!targetConsultationId,
  });
  const matchedConsultation = myConsultations?.find(
    (c) => c.id === targetConsultationId,
  );
  const matchingFollowUp = followUps.isError ? undefined : selectFollowUp(myFollowUps, targetConsultationId, false);

  const savedFollowUp = followUpForSession(myFollowUps, targetConsultationId);
  useExpiryRefresh(savedFollowUp?.status === "BOOKED" ? savedFollowUp.holdExpiresAt : undefined);
  const refreshRecommendations = followUps.refetch;
  useEffect(() => {
    if (!focused || !isResultReady || savedFollowUp || matchingFollowUp || !refreshRecommendations) return;
    // Late publication only needs an ISSUED lookup until a recommendation appears.
    const controller = new AbortController();
    const check = async () => {
      try {
        const issued = await followUpService.hasIssuedRecommendation(targetConsultationId, controller.signal);
        if (issued && !controller.signal.aborted) void refreshRecommendations({ cancelRefetch: false });
      } catch {
        // Let the shared query expose a retry action on a persistent failure.
        if (!controller.signal.aborted) void refreshRecommendations({ cancelRefetch: false });
      }
    };
    const timers = [5000, 15000, 30000].map(delay => setTimeout(check, delay));
    return () => {
      controller.abort();
      timers.forEach(timer => clearTimeout(timer));
    };
  }, [focused, isResultReady, targetConsultationId, savedFollowUp, matchingFollowUp, refreshRecommendations]);
  const hasRecommendation = sessionRecommendations(myFollowUps, targetConsultationId).length > 0;
  const followUpStatus = followUps.isError ? "Status belum bisa dimuat"
    : followUps.isLoading || followUps.isFetching ? "Memeriksa rekomendasi"
    : sessionRecommendations(myFollowUps, targetConsultationId).length > 1
      ? "Ada beberapa rekomendasi untuk sesi ini. Periksa kembali."
      : followUpLabel(savedFollowUp);
  const showScheduleDetails = !followUps.isError && !savedFollowUp?.requiresAdminReview &&
    (savedFollowUp?.status === "BOOKED" || savedFollowUp?.status === "CONFIRMED");
  const openFollowUp = (step: "picker" | "recommendation") => {
    haptics.selection();
    router.push({
      pathname: ROUTES.PATIENT.FOLLOW_UPS,
      params: { consultationId: targetConsultationId, step },
    });
  };

  // Toggle between Screen 46 ("completed") and Screen 47 ("result")
  const [activeView, setActiveView] = useState<"completed" | "result">(
    initialStep === "result" ? "result" : "completed",
  );
  const [showCrisisHelp, setShowCrisisHelp] = useState(false);

  useEffect(() => {
    setActiveView(initialStep === "result" ? "result" : "completed");
    setShowCrisisHelp(false);
  }, [initialStep, targetConsultationId]);


  const practitionerName = needsName
    ? matchedConsultation?.practitionerName?.trim() || "Praktisi"
    : publishedName;

  const handleBackToHome = () => {
    haptics.light();
    router.replace(ROUTES.PATIENT.DASHBOARD);
  };

  const navigationRoutes = useOptionalNavigationRoutes();
  const handleSummaryBack = useCallback(() => {
    if (fromPayment === "true") {
      exitToSafePatientRoute(router, navigationRoutes, ROUTES.PATIENT.HISTORY, {
        clearPaymentStack: true,
        rootAnchor: ROUTES.PATIENT.DASHBOARD,
      });
      return;
    }
    if (initialStep === "result") {
      safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
      return;
    }
    setActiveView("completed");
  }, [fromPayment, initialStep, navigationRoutes, router]);

  useFocusEffect(
    useCallback(() => {
      if (showCrisisHelp) {
        const modalSub = BackHandler.addEventListener("hardwareBackPress", () => {
          setShowCrisisHelp(false);
          return true;
        });
        return () => modalSub.remove();
      }
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (activeView === "result" && canViewResult) {
          handleSummaryBack();
          return true;
        }
        if (fromPayment === "true") {
          exitToSafePatientRoute(router, navigationRoutes, ROUTES.PATIENT.HISTORY, {
            clearPaymentStack: true,
            rootAnchor: ROUTES.PATIENT.DASHBOARD,
          });
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [activeView, canViewResult, fromPayment, handleSummaryBack, navigationRoutes, router, showCrisisHelp]),
  );


  return (
    <SafeAreaView className="flex-1 bg-background">
      {activeView === "completed" || !canViewResult ? (
        /* Screen 46: Sesi Selesai */
        <SessionCompletedView
          isResultReady={isResultReady}
          missingSession={!targetConsultationId}
          loading={results.isLoading}
          offline={results.isPaused}
          unavailable={results.isError && !resultDetail}
          onOpenHistory={() => fromPayment !== "true" ? router.replace(ROUTES.PATIENT.HISTORY) : exitToSafePatientRoute(router, navigationRoutes, ROUTES.PATIENT.HISTORY, {
            clearPaymentStack: true,
            rootAnchor: ROUTES.PATIENT.DASHBOARD,
          })}
          onRetry={targetConsultationId && !results.isFetching ? () => void results.refetch() : undefined}
          onBackToHome={handleBackToHome}
          onViewResult={canViewResult ? () => setActiveView("result") : undefined}
        />
      ) : (
        /* Screen 47: Hasil Konsultasi */
        <ConsultationResultView
          dateLabel={(() => {
            const rawDate = resultDetail?.sessionDate;
            if (!rawDate) return "Tanggal belum tersedia";
            const d = new Date(rawDate);
            return Number.isNaN(d.getTime())
              ? "Tanggal belum tersedia"
              : d.toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                });
          })()}
          practitionerName={practitionerName}
          doctorNotes={resultDetail?.patientFacingAdvice || undefined}
          documents={resultDetail && <>
            <PatientDocuments result={resultDetail} />
            {!matchingFollowUp && (hasRecommendation || followUps.isError) && (
              <Box className="border border-border rounded-2xl p-4 bg-card gap-2">
                <Heading size="sm">Sesi lanjutan</Heading>
                <UiText>{followUpStatus}</UiText>
                {!followUps.isLoading && (
                  <Button variant="outline" isDisabled={followUps.isFetching} onPress={() => {
                    if (showScheduleDetails) openFollowUp("recommendation");
                    else void followUps.refetch();
                  }}>
                    <ButtonText>{showScheduleDetails ? "Lihat status jadwal" : "Periksa status"}</ButtonText>
                  </Button>
                )}
              </Box>
            )}
          </>}
          showFollowUpSection={Boolean(matchingFollowUp)}
          followUpDeadline={
            matchingFollowUp?.validUntil
              ? `${new Date(matchingFollowUp.validUntil).toLocaleDateString("id-ID")}`
              : "-"
          }
          onBack={handleSummaryBack}
          onViewFollowUpDetail={() => openFollowUp("recommendation")}
          onSelectFollowUpSchedule={() => openFollowUp("picker")}
          onOpenCrisisHelp={() => setShowCrisisHelp(true)}
        />
      )}

      {matchedConsultation?.status === "FINISHED" && (
        <Button variant="outline" size="lg" className="mx-5 mb-3" onPress={() => router.push({
          pathname: ROUTES.PATIENT.RATING,
          params: { consultationId: targetConsultationId },
        })}>
          <ButtonText>Beri ulasan</ButtonText>
        </Button>
      )}

      {/* Emergency Crisis Help Modal */}
      <CrisisHelpModal
        isOpen={showCrisisHelp}
        onClose={() => setShowCrisisHelp(false)}
      />
    </SafeAreaView>
  );
}
