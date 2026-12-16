import { consultationRestriction } from "@/features/profile/patient/consultationAccess";
import { useTriageQuestions } from "./useTriageQuestions";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { secureStorage } from "@/utils/storage";
import { useToast, Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import {
  useSubmitTriage,
  useStartDiditVerification,
  useMyVerificationStatus,
  usePatientProfile,
  usePsychometricForm,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { triageService } from "@/api/triage.service";
import { ApiError } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";
import { isKycVerifiedStatus } from "@/utils/profile-name";

export function useTriageForm({ emergency }: { emergency: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const { data: phq9Form, isFetching, refetch } = usePsychometricForm("PHQ9");

  const { activeQuestions, optionScale, optionLabels } = useTriageQuestions(phq9Form);
  const totalQuestions = activeQuestions.length;
  const reviewStepNumber = totalQuestions + 1;
  const successStepNumber = totalQuestions + 2;


  const [currentStep, setCurrentStep] = useState(0);
  const formReady = totalQuestions === 9 && optionScale.length === 4 &&
    new Set(optionLabels.map(label => label.trim())).size === optionScale.length &&
    new Set(activeQuestions.map(q => q.id)).size === totalQuestions &&
    phq9Form?.questions.every(q => q.id.trim() && q.questionText.trim() && q.options.length === 4 &&
      optionScale.every((option, index) => option.value === index && option.label.trim() &&
        q.options.some(o => o.value === option.value && o.label === option.label)));
  const [submittedTriageId, setSubmittedTriageId] = useState<string | undefined>(undefined);
  const submitAttemptKeyRef = React.useRef<{
    signature: string;
    key: string;
    createdAtMs: number;
    resumedFromStorage?: boolean;
  } | null>(null);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const submitting = React.useRef(false);

  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [isKycLaunching, setIsKycLaunching] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(emergency);
  const [exitModalOpen, setExitModalOpen] = useState(false);

  const submitTriageMutation = useSubmitTriage();
  const startKycMutation = useStartDiditVerification();
  const { data: kycStatus, refetch: refetchKyc } = useMyVerificationStatus();
  const { data: patient, refetch: refetchPatient } = usePatientProfile({
    enabled: true,
  });

  const isKycVerified = isKycVerifiedStatus(kycStatus?.status);
  const hasPatientProfile = Boolean(patient?.id);
  const restriction = consultationRestriction(patient?.status);
  const draftScope = patient?.userId || patient?.id;
  const draftReady = Boolean(draftScope && totalQuestions > 0);
  const draftKey = `seraphany.triage_draft.${(draftScope || "default").replace(/[^A-Za-z0-9._-]/g, "_")}`;
  const draftHydratedRef = useRef(false);
  const userTouchedRef = useRef(false);
  const restoredStepRef = useRef(0);
  const currentStepRef = useRef(currentStep);
  currentStepRef.current = currentStep;

  useEffect(() => {
    draftHydratedRef.current = false;
    if (!draftReady) return;
    let active = true;
    void secureStorage.getItem(draftKey).then((raw) => {
      if (!active || submittedTriageId) return;
      if (!raw) {
        draftHydratedRef.current = true;
        return;
      }
      try {
        const parsed = JSON.parse(raw) as {
          answers?: Record<string, number>;
          currentStep?: number;
          submitAttempt?: { signature?: string; key?: string; createdAtMs?: number };
        };
        if (parsed.answers && typeof parsed.answers === "object") {
          setAnswers((prev) => ({ ...parsed.answers, ...prev }));
        }
        if (
          parsed.submitAttempt?.signature &&
          parsed.submitAttempt?.key &&
          typeof parsed.submitAttempt.createdAtMs === "number" &&
          Number.isFinite(parsed.submitAttempt.createdAtMs)
        ) {
          submitAttemptKeyRef.current = {
            signature: parsed.submitAttempt.signature,
            key: parsed.submitAttempt.key,
            createdAtMs: parsed.submitAttempt.createdAtMs,
            resumedFromStorage: true,
          };
        }
        if (typeof parsed.currentStep === "number" && parsed.currentStep >= 1 && parsed.currentStep <= reviewStepNumber) {
          restoredStepRef.current = parsed.currentStep;
          if (!userTouchedRef.current || currentStepRef.current <= 1) {
            setCurrentStep(parsed.currentStep);
          }
        }
      } catch {
        // Ignore corrupt triage draft
      } finally {
        draftHydratedRef.current = true;
      }
    }).catch(() => {
      if (active) draftHydratedRef.current = true;
    });
    return () => { active = false; };
  }, [draftKey, draftReady, reviewStepNumber, submittedTriageId]);

  const handleStartQuestions = useCallback(() => {
    setCurrentStep((prev) => {
      if (prev >= 1) return prev;
      return restoredStepRef.current >= 1 ? restoredStepRef.current : 1;
    });
  }, []);

  useEffect(() => {
    if (!draftReady || !draftHydratedRef.current || submittedTriageId) return;
    if (Object.keys(answers).length === 0 && currentStep <= 1) return;
    void secureStorage
      .setItem(
        draftKey,
        JSON.stringify({
          answers,
          currentStep,
          ...(submitAttemptKeyRef.current ? { submitAttempt: submitAttemptKeyRef.current } : {}),
        }),
      )
      .catch(() => {});
  }, [answers, currentStep, draftKey, draftReady, submittedTriageId]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (submitting.current) return true;
        if (submittedTriageId) return false;
        if (exitModalOpen) { setExitModalOpen(false); return true; }
        if (kycModalOpen) { setKycModalOpen(false); return true; }
        if (onboardingModalOpen) { setOnboardingModalOpen(false); return true; }
        if (emergencyModalOpen) { setEmergencyModalOpen(false); return true; }
        if (currentStep > 1) {
          setCurrentStep((prev) => Math.max(1, prev - 1));
          return true;
        }
        if (currentStep === 1) {
          setExitModalOpen(true);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [currentStep, emergencyModalOpen, exitModalOpen, kycModalOpen, onboardingModalOpen, submittedTriageId]),
  );

  const handleSelectOption = useCallback(
    (questionId: string, label: string) => {
      if (submitting.current || submittedTriageId) return;
      userTouchedRef.current = true;
      const matched = optionScale.find((o) => o.label === label);
      if (!matched) return;
      const numericValue = matched.value;
      setAnswers((prev) => ({
        ...prev,
        [questionId]: numericValue,
      }));
    },
    [optionScale, submittedTriageId],
  );

  const handleLaunchDidit = async () => {
    haptics.selection();
    setIsKycLaunching(true);
    try {
      const session = await startKycMutation.mutateAsync();
      await launchDiditVerification(session, {
        onApproved: () => {
          haptics.success();
          setKycModalOpen(false);
          refetchKyc();
          if (!hasPatientProfile) {
            setOnboardingModalOpen(true);
            return;
          }
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="success">
                <ToastTitle>Verifikasi Berhasil</ToastTitle>
                <ToastDescription>
                  Identitas Anda telah terverifikasi. Silakan kirim jawaban triase Anda.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onCompleted: () => refetchKyc(),
        onFallbackUrlLaunched: () => setKycModalOpen(false),
        onError: (err) => {
          haptics.error();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="error">
                <ToastTitle>Kendala Verifikasi</ToastTitle>
                <ToastDescription>{actionErrorMessage(err, "Verifikasi identitas belum bisa dimulai. Silakan coba lagi.")}</ToastDescription>
              </Toast>
            ),
          });
        },
      });
    } catch (err: unknown) {
      haptics.error();
      const msg = actionErrorMessage(err, "Gagal memulai sesi verifikasi identitas.");
      if (msg.toLowerCase().includes("already been completed")) {
        await refetchKyc();
        setKycModalOpen(false);
        if (!hasPatientProfile) {
          setOnboardingModalOpen(true);
        } else {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Identitas Sudah Terverifikasi</ToastTitle>
                <ToastDescription>
                  Silakan tekan Kirim & Cari Praktisi kembali untuk melanjutkan.
                </ToastDescription>
              </Toast>
            ),
          });
        }
        return;
      }
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Gagal Memulai</ToastTitle>
            <ToastDescription>{msg}</ToastDescription>
          </Toast>
        ),
      });
    } finally {
      setIsKycLaunching(false);
    }
  };

  const handleBackToDashboard = () => {
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
  };

  const dispatchTriageMutation = (
    numericAnswers: Record<string, number>,
    idempotencyKey: string,
  ) => {
    submitTriageMutation.mutate(
      {
        patientId: patient?.id,
        dto: {
          questionnaireType: "PHQ_9",
          assessmentType: "SELF_ASSESSMENT",
          answers: numericAnswers,
        },
        idempotencyKey,
      },
      {
        onSuccess: (data) => {
          if (!data.id?.trim() || (patient?.id && data.patientId !== patient.id)) {
            haptics.error();
            toast.show({
              placement: "top",
              render: ({ id }) => (
                <Toast nativeID={id} action="error">
                  <ToastTitle>Triase belum terkonfirmasi. Periksa profil dan coba lagi.</ToastTitle>
                </Toast>
              ),
            });
            return;
          }
          haptics.success();
          submitAttemptKeyRef.current = null;
          setSubmittedTriageId(data.id);
          void secureStorage.removeItem(draftKey).catch(() => {});
          setCurrentStep(successStepNumber);
        },
        onSettled: () => { submitting.current = false; },
        onError: async (err) => {
          if (err instanceof ApiError && err.statusCode === 403) {
            haptics.error();
            // Refresh live KYC & patient status so stale cache never re-prompts verified KYC
            const [latestKycRes, latestPatientRes] = await Promise.allSettled([
              refetchKyc(),
              refetchPatient(),
            ]);
            const resolvedKycVerified =
              (latestKycRes.status === "fulfilled" &&
                isKycVerifiedStatus(latestKycRes.value.data?.status)) ||
              isKycVerified;
            const resolvedHasPatient =
              (latestPatientRes.status === "fulfilled" &&
                Boolean(latestPatientRes.value.data?.id)) ||
              hasPatientProfile;

            if (resolvedKycVerified && !resolvedHasPatient) {
              setOnboardingModalOpen(true);
            } else if (!resolvedKycVerified) {
              setKycModalOpen(true);
            } else {
              toast.show({
                placement: "top",
                render: ({ id }) => (
                  <Toast nativeID={id} action="error">
                    <ToastTitle>Akses Ditolak</ToastTitle>
                    <ToastDescription>
                      {actionErrorMessage(err, "Status profil pasien belum aktif untuk triase.")}
                    </ToastDescription>
                  </Toast>
                ),
              });
            }
            return;
          }
          haptics.error();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="error">
                <ToastTitle>Gagal Mengirim Triase</ToastTitle>
                <ToastDescription>
                  {actionErrorMessage(err, "Terjadi kendala jaringan saat mengirim jawaban.")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
  };

  const handleSubmitTriage = (): Promise<void> | void => {
    if (restriction || submitting.current || submittedTriageId || !formReady) return;
    const missing = activeQuestions.findIndex(q => !optionScale.some(o => o.value === answers[q.id]));
    if (missing >= 0) {
      setCurrentStep(missing + 1);
      return;
    }
    submitting.current = true;
    haptics.medium();

    const numericAnswers = Object.fromEntries(activeQuestions.map(q => [q.id, answers[q.id]]));
    const signature = JSON.stringify([patient?.id, phq9Form?.version, numericAnswers]);
    const existing = submitAttemptKeyRef.current;

    if (existing && existing.signature === signature && existing.resumedFromStorage) {
      existing.resumedFromStorage = false;
      return triageService
        .getMyLatest()
        .catch(() => null)
        .then((latest) => {
          if (
            latest?.id?.trim() &&
            (!patient?.id || latest.patientId === patient.id) &&
            Date.parse(latest.createdAt) >= existing.createdAtMs - 5000
          ) {
            haptics.success();
            submitAttemptKeyRef.current = null;
            setSubmittedTriageId(latest.id);
            void secureStorage.removeItem(draftKey).catch(() => {});
            setCurrentStep(successStepNumber);
            submitting.current = false;
            return;
          }
          dispatchTriageMutation(numericAnswers, existing.key);
        });
    }

    const attempt =
      existing && existing.signature === signature
        ? existing
        : {
            signature,
            key: `triage-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
            createdAtMs: Date.now(),
          };
    submitAttemptKeyRef.current = attempt;

    if (draftReady) {
      void secureStorage
        .setItem(
          draftKey,
          JSON.stringify({
            answers,
            currentStep,
            submitAttempt: {
              signature: attempt.signature,
              key: attempt.key,
              createdAtMs: attempt.createdAtMs,
            },
          }),
        )
        .catch(() => {});
    }

    dispatchTriageMutation(numericAnswers, attempt.key);
  };

  const reviewAnswerLabels = useMemo(() => {
    const mapped: Record<string, string> = {};
    for (const q of activeQuestions) {
      const val = answers[q.id];
      if (typeof val === "number") {
        const matched = optionScale.find((o) => o.value === val);
        mapped[q.id] = matched ? matched.label : String(val);
      }
    }
    return mapped;
  }, [activeQuestions, answers, optionScale]);

  const currentQuestion =
    currentStep >= 1 && currentStep <= totalQuestions
      ? activeQuestions[currentStep - 1]
      : undefined;

  const selectedLabel = currentQuestion
    ? typeof answers[currentQuestion.id] === "number"
      ? optionScale.find((o) => o.value === answers[currentQuestion.id])?.label || ""
      : ""
    : "";

  return {
    restriction, router, isFetching, refetch, activeQuestions, totalQuestions, reviewStepNumber,
    optionLabels, currentStep, setCurrentStep, handleStartQuestions, formReady, submittedTriageId, kycModalOpen,
    setKycModalOpen, onboardingModalOpen, setOnboardingModalOpen, isKycLaunching,
    emergencyModalOpen, setEmergencyModalOpen, exitModalOpen, setExitModalOpen,
    submitTriageMutation, handleSelectOption, handleLaunchDidit, handleBackToDashboard,
    handleSubmitTriage, reviewAnswerLabels, currentQuestion, selectedLabel,
  };
}
