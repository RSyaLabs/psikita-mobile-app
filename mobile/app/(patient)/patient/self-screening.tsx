import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, BackHandler } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";
import {
  ScreeningCatalogView,
  ScreeningQuestionView,
  ScreeningResultView,
  type ScreeningHistoryItem,
} from "@/components/patient/screening";
import {
  usePsychometricInstruments,
  usePsychometricForm,
  useMyAssessments,
  useSubmitPatientAssessment,
} from "@/hooks/queries/psychometrics";
import { ROUTES } from "@/constants/routes";
import {
  psychometricsService,
  normalizePsychometricCode,
  type PatientAssessmentDto,
} from "@/api/psychometrics.service";
import { safeNavigateBack } from "@/utils/navigation";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useAuth } from "@/hooks/useAuth";
import {
  buildScreeningDraftKey,
  loadScreeningDraft,
  removeScreeningDraft,
  saveScreeningDraft,
} from "@/features/screening/screeningDraft";

function assessmentDate(item: PatientAssessmentDto) {
  const date = new Date(item.completedAt || item.createdAt);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
    : "";
}

export default function SelfScreeningScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const params = useLocalSearchParams<{ step?: string; code?: string }>();
  const [code, setCode] = useState(() =>
    (params.step === "form" || params.step === "question") && params.code
      ? normalizePsychometricCode(params.code) : "",
  );
  const [result, setResult] = useState<PatientAssessmentDto>();
  const [reading, setReading] = useState(false);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, number>>({});
  const [draftReadyKey, setDraftReadyKey] = useState("");
  const busy = useRef(false);
  const catalog = usePsychometricInstruments();
  const assessments = useMyAssessments();
  const form = usePsychometricForm(code || undefined);
  const submit = useSubmitPatientAssessment();
  const instruments = catalog.data ?? [];
  const findInstrument = (value: string) =>
    instruments.find(item => normalizePsychometricCode(item.code) === normalizePsychometricCode(value));

  const instrumentVersion = form.data?.version ?? (code ? findInstrument(code)?.version : undefined);
  const screeningDraftKey = buildScreeningDraftKey(userId, code, instrumentVersion);

  useEffect(() => {
    if (!code) {
      setDraftAnswers({});
      setDraftReadyKey("");
      return;
    }
    let active = true;
    void loadScreeningDraft({
      userId,
      code,
      version: instrumentVersion,
    }).then((loaded) => {
      if (!active) return;
      setDraftAnswers(loaded);
      setDraftReadyKey(screeningDraftKey || code);
    }).catch(() => {
      if (active) {
        setDraftAnswers({});
        setDraftReadyKey(screeningDraftKey || code);
      }
    });
    return () => { active = false; };
  }, [code, instrumentVersion, screeningDraftKey, userId]);

  const handleDraftAnswersChange = useCallback((next: Record<string, number>) => {
    setDraftAnswers(next);
    if (!screeningDraftKey || !userId || !code || !instrumentVersion) return;
    void saveScreeningDraft({
      userId,
      code,
      version: instrumentVersion,
      answers: next,
    });
  }, [code, instrumentVersion, screeningDraftKey, userId]);

  const history = (assessments.data ?? [])
    .filter(item => item.status === "COMPLETED" && item.id && item.typeCode)
    .map(item => ({
      id: item.id,
      code: item.typeCode,
      testName: findInstrument(item.typeCode)?.title || "Tes mandiri",
      category: item.result?.severity?.label || "Selesai",
      date: assessmentDate(item),
    }));

  const openCatalog = useCallback(() => {
    if (busy.current) return;
    setResult(undefined);
    setCode("");
  }, []);

  const backToDashboard = useCallback(
    () => safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD),
    [router],
  );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (busy.current) return true;
        if (result || code) {
          openCatalog();
          return true;
        }
        backToDashboard();
        return true;
      });
      return () => sub.remove();
    }, [backToDashboard, code, openCatalog, result]),
  );

  async function openHistory(item: ScreeningHistoryItem) {
    if (busy.current) return;
    busy.current = true;
    setReading(true);
    try {
      const detail = await psychometricsService.getMyAssessment(item.id);
      if (detail.id !== item.id || detail.status !== "COMPLETED" ||
          normalizePsychometricCode(detail.typeCode) !== normalizePsychometricCode(item.code)) {
        Alert.alert("Hasil belum tersedia", "Muat ulang riwayat dan coba lagi.");
        return;
      }
      setResult(detail);
    } catch (error) {
      Alert.alert("Hasil belum dapat dimuat", actionErrorMessage(error, "Silakan coba lagi."));
    } finally {
      busy.current = false;
      setReading(false);
    }
  }

  async function save(answers: Record<string, number>) {
    if (busy.current || !form.data) return;
    const version = form.data.version ?? findInstrument(code)?.version;
    if (!version || !form.data.questions.length) {
      Alert.alert("Tes belum tersedia", "Muat ulang daftar tes dan coba lagi.");
      return;
    }
    const questions = form.data.questions;
    if (!questions.every(q => q.options.some(option => option.value === answers[q.id]))) {
      Alert.alert("Jawaban belum lengkap", "Periksa kembali setiap pertanyaan.");
      return;
    }
    busy.current = true;
    try {
      const saved = await submit.mutateAsync({
        typeCode: code,
        version,
        answers,
      });
      if (saved.status !== "COMPLETED" || !saved.result) {
        Alert.alert("Jawaban diterima", "Periksa riwayat untuk melihat hasil saat tersedia.");
      } else {
        setResult(saved);
      }
      void removeScreeningDraft({
        userId,
        code,
        version,
      });
      setDraftAnswers({});
      setCode("");
    } catch (error) {
      Alert.alert("Jawaban belum dapat disimpan", actionErrorMessage(error, "Silakan coba lagi."));
    } finally {
      busy.current = false;
    }
  }

  const crisisHelp = () => router.push({
    pathname: ROUTES.PATIENT.COMMUNITY,
    params: { step: "crisis" },
  });

  if (reading) return <LoadingState label="Memuat hasil" fullScreen onBack={openCatalog} />;
  if (result) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <ScreeningResultView
          testCode={result.typeCode}
          testTitle={findInstrument(result.typeCode)?.title || "Tes mandiri"}
          categoryLabel={result.result?.severity?.label || "Selesai"}
          totalScore={result.result?.totalScore}
          dateStr={assessmentDate(result)}
          explanation={result.result?.severity?.description}
          onBack={openCatalog}
          onViewFeedTopic={() => router.push(ROUTES.PATIENT.COMMUNITY)}
          onConsultDoctor={() => router.push(ROUTES.PATIENT.TRIAGE)}
          onOpenCrisisHelp={crisisHelp}
          onBackToCatalog={openCatalog}
        />
      </SafeAreaView>
    );
  }
  if (code) {
    if (form.isLoading) return <LoadingState label="Memuat pertanyaan" fullScreen onBack={openCatalog} />;
    const data = form.data;
    if (!data?.questions.length || normalizePsychometricCode(data.code) !== code ||
        data.questions.some(q => !q.questionText.trim() || !q.options.length)) {
      return <ErrorState label="Pertanyaan belum tersedia" retryLabel="Kembali ke daftar" onRetry={openCatalog} fullScreen onBack={openCatalog} />;
    }
    return (
      <SafeAreaView className="flex-1 bg-background">
        <ScreeningQuestionView
          key={`${userId ?? "anon"}:${code}:v${instrumentVersion ?? 0}:${draftReadyKey === (screeningDraftKey || code) ? "ready" : "loading"}`}
          testTitle={data.title}
          questions={data.questions}
          initialAnswers={draftReadyKey === (screeningDraftKey || code) ? draftAnswers : {}}
          onAnswersChange={handleDraftAnswersChange}
          busy={submit.isPending}
          onBack={openCatalog}
          onSubmit={save}
        />
      </SafeAreaView>
    );
  }
  if (catalog.isLoading) return <LoadingState label="Memuat daftar tes" fullScreen onBack={backToDashboard} />;
  if (!instruments.length && !history.length) {
    return (
      <ErrorState
        label="Daftar tes belum tersedia"
        fullScreen
        onBack={backToDashboard}
        onRetry={() => {
          void catalog.refetch();
          void assessments.refetch();
        }}
      />
    );
  }
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScreeningCatalogView
        instruments={instruments}
        history={history}
        onBack={backToDashboard}
        onSelectInstrument={item => setCode(normalizePsychometricCode(item.code))}
        onViewHistoryItem={openHistory}
        onOpenCrisisHelp={crisisHelp}
      />
    </SafeAreaView>
  );
}
