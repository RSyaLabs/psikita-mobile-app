import React, { useState, useEffect } from "react";
import { Alert, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, VStack } from "@/components/ui";
import {
  ScreeningCatalogView,
  ScreeningQuestionView,
  ScreeningResultView,
  FALLBACK_INSTRUMENTS,
  FALLBACK_QUESTIONS,
  type ScreeningHistoryItem,
} from "@/components/patient/screening";
import {
  usePsychometricInstruments,
  usePsychometricForm,
  useMyAssessments,
  useSubmitPatientAssessment,
} from "@/hooks/useApiQueries";
import { ApiError } from "@/api/client";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import {
  psychometricsService,
  PsychometricInstrumentDto,
  normalizePsychometricCode,
} from "@/api/psychometrics.service";
import { safeNavigateBack } from "@/utils/navigation";

function resolveScreeningStep(step?: string): "catalog" | "form" | "result" {
  if (step === "form" || step === "question") return "form";
  if (step === "result") return "result";
  return "catalog";
}

export default function SelfScreeningScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    step?: string;
    code?: string;
    guest?: string;
  }>();

  const isGuest = params.guest === "true";

  // Mode: "catalog" (TR1) | "form" (TR2) | "result" (TR3)
  const [currentStep, setCurrentStep] = useState<"catalog" | "form" | "result">(
    () => resolveScreeningStep(params.step),
  );
  const [selectedCode, setSelectedCode] = useState<string>(() =>
    normalizePsychometricCode(params.code || "DASS21"),
  );

  useEffect(() => {
    setCurrentStep(resolveScreeningStep(params.step));
  }, [params.step]);

  useEffect(() => {
    if (params.code) {
      setSelectedCode(normalizePsychometricCode(params.code));
    }
  }, [params.code]);

  const [testResult, setTestResult] = useState<{
    score: number;
    maxScore: number;
    category: string;
    explanation?: string;
  }>({
    score: 0,
    maxScore: 0,
    category: "-",
    explanation: "",
  });

  const { data: instrumentsData } = usePsychometricInstruments();
  const { data: formData, isLoading: isFormLoading } =
    usePsychometricForm(selectedCode);
  const { data: myAssessments } = useMyAssessments({ enabled: !isGuest });
  const submitAssessmentMutation = useSubmitPatientAssessment();

  const instruments =
    instrumentsData && instrumentsData.length > 0
      ? instrumentsData
      : FALLBACK_INSTRUMENTS;

  const historyItems: ScreeningHistoryItem[] = React.useMemo(() => {
    if (isGuest || !myAssessments) return [];
    return myAssessments
      .filter((item) => item.status === "COMPLETED")
      .map((item) => {
        const inst = instruments.find(
          (candidate) =>
            normalizePsychometricCode(candidate.code) ===
            normalizePsychometricCode(item.typeCode),
        );
        const dateObj = item.completedAt || item.createdAt;
        const parsedDate = dateObj ? new Date(dateObj) : null;
        return {
          id: item.id,
          code: normalizePsychometricCode(item.typeCode),
          testName: inst?.title || item.typeCode,
          category: item.result?.severity?.label || "Selesai dinilai server",
          score: item.result?.totalScore ?? 0,
          maxScore: (inst?.totalQuestions ?? 9) * 3,
          date:
            parsedDate && !Number.isNaN(parsedDate.getTime())
              ? parsedDate.toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "-",
        };
      });
  }, [isGuest, myAssessments, instruments]);

  const currentInstrument =
    instruments.find(
      (i) => normalizePsychometricCode(i.code) === normalizePsychometricCode(selectedCode),
    ) || instruments[0];

  const questions =
    formData && formData.questions && formData.questions.length > 0
      ? formData.questions
      : FALLBACK_QUESTIONS;

  const handleSelectInstrument = (inst: PsychometricInstrumentDto) => {
    setSelectedCode(normalizePsychometricCode(inst.code));
    setCurrentStep("form");
  };

  const handleViewHistoryItem = async (item: ScreeningHistoryItem) => {
    setSelectedCode(normalizePsychometricCode(item.code));
    if (isGuest) {
      setTestResult({
        score: item.score,
        maxScore: item.maxScore,
        category: item.category,
        explanation: `Catatan historis dari tes mandiri ${item.testName} pada ${item.date}.`,
      });
      setCurrentStep("result");
      return;
    }

    try {
      const detail = await psychometricsService.getMyAssessment(item.id);
      const category = detail.result?.severity?.label || item.category;
      const score =
        typeof detail.result?.totalScore === "number"
          ? detail.result.totalScore
          : item.score;
      setTestResult({
        score,
        maxScore: item.maxScore,
        category,
        explanation: `Berdasarkan hasil tersimpan dari server untuk tes ${item.testName} (${item.date}), tingkat gejala Anda tergolong ${category.toLowerCase()}.`,
      });
      setCurrentStep("result");
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Memuat Detail Tes",
        err instanceof ApiError
          ? err.message
          : "Tidak dapat mengambil detail tes dari server.",
      );
    }
  };

  const handleSubmitAnswers = (answers: Record<string, number>) => {
    const totalScore = Object.values(answers).reduce((acc, curr) => acc + curr, 0);
    const maxScore = questions.length * 3;

    let fallbackCategory = "Gejala Ringan";
    if (totalScore >= 15) {
      fallbackCategory = "Kecemasan Berat";
    } else if (totalScore >= 8) {
      fallbackCategory = "Kecemasan Sedang";
    }

    if (isGuest) {
      setTestResult({
        score: totalScore,
        maxScore,
        category: fallbackCategory,
        explanation: `Berdasarkan jawaban Anda pada tes ${currentInstrument.title}, terdeteksi ${fallbackCategory.toLowerCase()}. Hasil ini bukan diagnosis klinis resmi.`,
      });
      haptics.success();
      setCurrentStep("result");
      return;
    }

    submitAssessmentMutation.mutate(
      {
        typeCode: selectedCode,
        version: currentInstrument.version ?? 1,
        answers,
      },
      {
        onSuccess: (assessment) => {
          const result = assessment.result;
          const category = result?.severity?.label || "Tersimpan";
          const explanation =
            result?.severity?.description ||
            `Berdasarkan penilaian server pada tes ${currentInstrument.title}, hasil Anda berada pada kategori ${category.toLowerCase()}. Hasil ini bukan diagnosis klinis resmi.`;
          setTestResult({
            score:
              typeof result?.totalScore === "number"
                ? result.totalScore
                : totalScore,
            maxScore,
            category,
            explanation,
          });
          haptics.success();
          setCurrentStep("result");
        },
        onError: (err: unknown) => {
          haptics.error();
          Alert.alert(
            "Gagal Memproses Hasil",
            err instanceof ApiError
              ? err.message
              : "Terjadi kendala saat menghitung skor dari server.",
          );
        },
      },
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "left", "right"]}>
      {currentStep === "form" && !isGuest && isFormLoading && !formData ? (
        <VStack className="flex-1 items-center justify-center gap-3 px-6">
          <ActivityIndicator size="large" color="#4A3B6B" />
          <Text size="sm" className="text-muted-foreground text-center">
            Memuat instrumen {currentInstrument.title}...
          </Text>
        </VStack>
      ) : currentStep === "form" ? (
        <ScreeningQuestionView
          testTitle={currentInstrument.title}
          questions={questions}
          onBack={() => setCurrentStep("catalog")}
          onSubmit={handleSubmitAnswers}
        />
      ) : currentStep === "result" ? (
        <ScreeningResultView
          testCode={selectedCode}
          testTitle={currentInstrument.title}
          categoryLabel={testResult.category}
          totalScore={testResult.score}
          maxScore={testResult.maxScore}
          explanation={testResult.explanation}
          onBack={() => setCurrentStep("catalog")}
          onViewFeedTopic={() => {
            router.push(ROUTES.PATIENT.COMMUNITY as never);
          }}
          onConsultDoctor={() => {
            router.push(ROUTES.PATIENT.TRIAGE as never);
          }}
          onOpenCrisisHelp={() => {
            router.push({
              pathname: ROUTES.PATIENT.COMMUNITY,
              params: { step: "crisis", guest: params.guest },
            } as any);
          }}
          onBackToCatalog={() => setCurrentStep("catalog")}
        />
      ) : (
        <ScreeningCatalogView
          instruments={instruments}
          history={historyItems}
          isGuest={isGuest}
          onBack={() => safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD)}
          onSelectInstrument={handleSelectInstrument}
          onViewHistoryItem={handleViewHistoryItem}
          onOpenCrisisHelp={() => {
            router.push({
              pathname: ROUTES.PATIENT.COMMUNITY,
              params: { step: "crisis", guest: params.guest },
            } as any);
          }}
        />
      )}
    </SafeAreaView>
  );
}
