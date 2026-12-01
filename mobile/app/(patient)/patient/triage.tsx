import React, { useState, useEffect, useMemo, useCallback } from "react";
import { ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShieldCheck, UserCheck } from "lucide-react-native";
import {
  Box,
  Button,
  ButtonSpinner,
  ButtonText,
  ScrollView,
  Text,
  VStack,
  HStack,
  Heading,
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useToast,
  Toast,
  ToastTitle,
  ToastDescription,
} from "@/components/ui";
import {
  TriageIntroStep,
  TriageQuestionStep,
  TriageReviewStep,
  TriageSuccessStep,
  TriageQuestion,
} from "@/components/patient/triage";
import { CrisisHelpModal } from "@/components/modals";
import { ROUTES } from "@/constants/routes";
import {
  useSubmitTriage,
  useStartDiditVerification,
  useMyVerificationStatus,
  usePatientProfile,
  usePsychometricForm,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { ApiError } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";
import { isKycVerifiedStatus } from "@/utils/profile-name";

// Canonical PHQ-9 fallback matching core-api's SubmitTriageHandler (q1..q9, numeric 0..3).
const FALLBACK_PHQ9_QUESTIONS: TriageQuestion[] = [
  {
    id: "q1",
    number: 1,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu kurang berminat atau bergairah dalam melakukan apapun?",
    shortTitle: "Kurang berminat atau bergairah dalam aktivitas harian",
  },
  {
    id: "q2",
    number: 2,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu merasa murung, sedih, atau putus asa?",
    shortTitle: "Merasa murung, sedih, atau putus asa",
  },
  {
    id: "q3",
    number: 3,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu sulit tidur, mudah terbangun, atau terlalu banyak tidur?",
    shortTitle: "Gangguan tidur (sulit tidur atau tidur berlebih)",
  },
  {
    id: "q4",
    number: 4,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu merasa lelah atau kurang bertenaga?",
    shortTitle: "Merasa lelah atau kurang bertenaga",
  },
  {
    id: "q5",
    number: 5,
    title: "Dalam 2 minggu terakhir, seberapa sering nafsu makanmu berkurang atau justru berlebih?",
    shortTitle: "Perubahan nafsu makan",
  },
  {
    id: "q6",
    number: 6,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu merasa kurang percaya diri atau mengecewakan diri/keluarga?",
    shortTitle: "Kurang percaya diri atau menyalahkan diri",
  },
  {
    id: "q7",
    number: 7,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu sulit berkonsentrasi pada suatu hal?",
    shortTitle: "Sulit berkonsentrasi dalam aktivitas",
  },
  {
    id: "q8",
    number: 8,
    title: "Dalam 2 minggu terakhir, seberapa sering kamu bergerak/berbicara sangat lambat atau merasa resah/gelisah?",
    shortTitle: "Perubahan gerak tubuh atau merasa gelisah",
  },
  {
    id: "q9",
    number: 9,
    title: "Dalam 2 minggu terakhir, seberapa sering muncul pikiran untuk menyakiti diri sendiri atau lebih baik tidak ada?",
    shortTitle: "Pikiran menyakiti diri atau keputusasaan berat",
  },
];

const FALLBACK_PHQ9_OPTIONS = [
  { value: 0, label: "Tidak sama sekali" },
  { value: 1, label: "Beberapa hari" },
  { value: 2, label: "Lebih dari separuh waktu yang dimaksud" },
  { value: 3, label: "Hampir setiap hari" },
];

export default function TriageScreen() {
  const router = useRouter();
  const toast = useToast();
  const { guest, mode, step } = useLocalSearchParams<{
    guest?: string;
    mode?: string;
    step?: string;
  }>();

  const isGuest = guest === "true";
  const isAssessment = mode === "assessment" || isGuest;

  const { data: phq9Form, isLoading: isFormLoading } = usePsychometricForm(
    isGuest ? undefined : "PHQ9",
  );

  const activeQuestions = useMemo<TriageQuestion[]>(() => {
    if (phq9Form?.questions && phq9Form.questions.length > 0) {
      return [...phq9Form.questions]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((q, idx) => ({
          id: q.id,
          number: idx + 1,
          title: q.questionText,
          shortTitle: q.questionText,
        }));
    }
    return FALLBACK_PHQ9_QUESTIONS;
  }, [phq9Form]);

  const totalQuestions = activeQuestions.length;
  const reviewStepNumber = totalQuestions + 1;
  const successStepNumber = totalQuestions + 2;

  const optionScale = useMemo(() => {
    const serverOpts = phq9Form?.questions?.[0]?.options;
    if (serverOpts && serverOpts.length > 0) {
      return [...serverOpts].sort((a, b) => a.value - b.value);
    }
    return FALLBACK_PHQ9_OPTIONS;
  }, [phq9Form]);

  const optionLabels = useMemo(() => optionScale.map((o) => o.label), [optionScale]);

  const parseStepParam = useCallback(
    (rawStep?: string): number => {
      if (rawStep === "review") return reviewStepNumber;
      if (rawStep === "emergency") return 0;
      const parsed = rawStep ? parseInt(rawStep, 10) : 0;
      return isNaN(parsed)
        ? 0
        : Math.min(Math.max(parsed, 0), successStepNumber);
    },
    [reviewStepNumber, successStepNumber],
  );

  const [currentStep, setCurrentStep] = useState<number>(() => parseStepParam(step));
  const [submittedTriageId, setSubmittedTriageId] = useState<string | undefined>(undefined);
  const submitAttemptKeyRef = React.useRef<{ signature: string; key: string } | null>(null);

  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    if (isGuest && step === "review") {
      const preset: Record<string, number> = {};
      FALLBACK_PHQ9_QUESTIONS.forEach((q, idx) => {
        preset[q.id] = idx === 2 ? 2 : 1;
      });
      return preset;
    }
    return {};
  });

  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [isKycLaunching, setIsKycLaunching] = useState(false);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(step === "emergency");
  const [exitModalOpen, setExitModalOpen] = useState(false);

  useEffect(() => {
    if (step) {
      setCurrentStep(parseStepParam(step));
    }
    if (step === "emergency") {
      setEmergencyModalOpen(true);
    }
  }, [step, parseStepParam]);

  const submitTriageMutation = useSubmitTriage();
  const startKycMutation = useStartDiditVerification();
  const { data: kycStatus, refetch: refetchKyc } = useMyVerificationStatus();
  const { data: patient, refetch: refetchPatient } = usePatientProfile({
    enabled: !isGuest,
  });

  const isKycVerified = isKycVerifiedStatus(kycStatus?.status);
  const hasPatientProfile = Boolean(patient?.id);

  const handleSelectOption = useCallback(
    (questionId: string, label: string) => {
      const matched = optionScale.find((o) => o.label === label);
      const numericValue = matched ? matched.value : 0;
      setAnswers((prev) => ({
        ...prev,
        [questionId]: numericValue,
      }));
    },
    [optionScale],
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
                <ToastDescription>{err.message}</ToastDescription>
              </Toast>
            ),
          });
        },
      });
    } catch (err: unknown) {
      haptics.error();
      const msg = err instanceof Error ? err.message : "Gagal memulai sesi verifikasi identitas.";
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
                  Silakan tekan Kirim & Cari Psikolog kembali untuk melanjutkan.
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
    safeNavigateBack(router, isGuest ? ROUTES.AUTH.LOGIN : ROUTES.PATIENT.DASHBOARD);
  };

  const handleSubmitTriage = () => {
    haptics.medium();

    let totalScore = 0;
    let hasSevere = false;
    const numericAnswers: Record<string, number> = {};
    for (const q of activeQuestions) {
      const val = typeof answers[q.id] === "number" ? answers[q.id] : 0;
      numericAnswers[q.id] = val;
      totalScore += val;
      if (val === 3) hasSevere = true;
    }

    const signature = JSON.stringify(numericAnswers);
    if (!submitAttemptKeyRef.current || submitAttemptKeyRef.current.signature !== signature) {
      submitAttemptKeyRef.current = {
        signature,
        key: `triage-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      };
    }

    submitTriageMutation.mutate(
      {
        dto: {
          score: totalScore,
          hasRedFlags: totalScore >= 10 || hasSevere,
          assessmentType: "SELF_ASSESSMENT",
          answers: numericAnswers,
        },
        idempotencyKey: submitAttemptKeyRef.current.key,
      },
      {
        onSuccess: (data) => {
          haptics.success();
          setSubmittedTriageId(data.id);
          if (isAssessment) {
            router.push({
              pathname: ROUTES.PATIENT.ASSESSMENT_RESULT,
              params: {
                triageId: data.id,
                guest: isGuest ? "true" : "false",
                mode: "assessment",
              },
            } as never);
          } else {
            setCurrentStep(successStepNumber);
          }
        },
        onError: async (err) => {
          if (isGuest) {
            haptics.medium();
            router.push({
              pathname: ROUTES.PATIENT.ASSESSMENT_RESULT,
              params: { guest: "true", mode: "assessment" },
            } as never);
            return;
          }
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
                      {err.message || "Status profil pasien belum aktif untuk triase."}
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
                  {err instanceof ApiError
                    ? err.message
                    : "Terjadi kendala jaringan saat mengirim jawaban."}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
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

  return (
    <SafeAreaView className="flex-1 bg-background">
      <Box className="w-full max-w-[640px] md:max-w-[720px] self-center flex-1">
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: 40,
            flexGrow: 1,
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* SCREEN 24: Mulai Konsultasi */}
          {currentStep === 0 && (
            <TriageIntroStep
              onStart={() => setCurrentStep(1)}
              onCancel={handleBackToDashboard}
              onOpenEmergency={() => setEmergencyModalOpen(true)}
            />
          )}

          {/* Loading live psychometric form */}
          {currentStep >= 1 &&
            currentStep <= totalQuestions &&
            !isGuest &&
            isFormLoading &&
            !phq9Form && (
              <VStack className="flex-1 items-center justify-center py-20 gap-3">
                <ActivityIndicator size="large" color="#4A3B6B" />
                <Text size="sm" className="text-muted-foreground">
                  Memuat instrumen triase klinis...
                </Text>
              </VStack>
            )}

          {/* SCREEN 25: Pertanyaan Triase (Dynamic PHQ9 from server / offline fallback) */}
          {currentQuestion && !( !isGuest && isFormLoading && !phq9Form ) && (
            <TriageQuestionStep
              currentStep={currentStep}
              totalSteps={totalQuestions}
              question={currentQuestion}
              options={optionLabels}
              selectedOption={selectedLabel}
              onSelectOption={(val) => handleSelectOption(currentQuestion.id, val)}
              onNext={() => setCurrentStep((prev) => prev + 1)}
              onBack={() => setCurrentStep((prev) => prev - 1)}
              onOpenExit={() => setExitModalOpen(true)}
            />
          )}

          {/* SCREEN 26: Periksa Jawaban Triase */}
          {currentStep === reviewStepNumber && (
            <TriageReviewStep
              questions={activeQuestions}
              answers={reviewAnswerLabels}
              isSubmitting={submitTriageMutation.isPending}
              onEditQuestion={(stepNum) => setCurrentStep(stepNum)}
              onBack={() => setCurrentStep(totalQuestions)}
              onSubmit={handleSubmitTriage}
            />
          )}

          {/* SCREEN 27: Jawaban Triase Diterima */}
          {currentStep === successStepNumber && (
            <TriageSuccessStep
              onGoToMatching={() =>
                router.push(
                  (submittedTriageId
                    ? {
                        pathname: ROUTES.PATIENT.MATCHING,
                        params: { triageId: submittedTriageId },
                      }
                    : ROUTES.PATIENT.MATCHING) as never,
                )
              }
              onOpenEmergency={() => setEmergencyModalOpen(true)}
            />
          )}
        </ScrollView>
      </Box>

      {/* SCREEN 28: Crisis Help Modal */}
      <CrisisHelpModal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        onContinueConsultation={() => setEmergencyModalOpen(false)}
        onBackToHome={() => {
          setEmergencyModalOpen(false);
          router.push(ROUTES.PATIENT.DASHBOARD as never);
        }}
      />

      {/* Exit Confirmation Modal */}
      <Modal isOpen={exitModalOpen} onClose={() => setExitModalOpen(false)}>
        <ModalBackdrop />
        <ModalContent className="w-full max-w-[380px] p-5 rounded-3xl bg-card border border-border/80">
          <ModalHeader className="pb-2">
            <Heading size="md" bold className="text-foreground">
              Keluar dari Pertanyaan?
            </Heading>
          </ModalHeader>
          <ModalBody className="py-2">
            <Text size="sm" className="text-muted-foreground leading-relaxed">
              Jawabanmu belum dikirim ke server. Kamu dapat kembali dan mengisi pertanyaan kapan saja.
            </Text>
          </ModalBody>
          <ModalFooter className="flex-col gap-2 pt-3">
            <Button
              size="sm"
              onPress={() => {
                haptics.light();
                setExitModalOpen(false);
              }}
              className="w-full bg-primary rounded-xl h-11"
            >
              <ButtonText className="text-sm font-bold text-white">
                Lanjut Mengisi
              </ButtonText>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                haptics.light();
                setExitModalOpen(false);
                router.push(ROUTES.PATIENT.DASHBOARD as never);
              }}
              className="w-full border-border/80 rounded-xl h-11"
            >
              <ButtonText className="text-sm font-semibold text-foreground">
                Keluar ke Beranda
              </ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Lengkapi Profil Pasien Modal (when KYC already VERIFIED but Patient profile missing) */}
      <Modal
        isOpen={onboardingModalOpen}
        onClose={() => setOnboardingModalOpen(false)}
      >
        <ModalBackdrop />
        <ModalContent className="w-full max-w-[420px] p-5 rounded-3xl bg-card border border-border/80">
          <ModalHeader className="pb-3 border-b border-border/70">
            <HStack space="sm" className="items-center">
              <Box className="w-10 h-10 rounded-xl bg-emerald-500/10 items-center justify-center">
                <UserCheck size={22} color="#10B981" />
              </Box>
              <VStack className="flex-1">
                <Heading size="md" bold className="text-foreground">
                  Lengkapi Profil Pasien
                </Heading>
                <Text size="sm" className="text-muted-foreground font-medium">
                  Identitas e-KTP Sudah Terverifikasi
                </Text>
              </VStack>
              <ModalCloseButton />
            </HStack>
          </ModalHeader>
          <ModalBody className="py-4">
            <VStack space="sm">
              <Text size="sm" className="text-foreground leading-relaxed">
                Identitas e-KTP Anda sudah <Text bold className="text-emerald-700">TERVERIFIKASI</Text>. Silakan lengkapi nomor telepon & alamat domisili untuk mengaktifkan rekam medis sebelum mengirim triase.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter className="flex-col gap-2 pt-3 border-t border-border/70">
            <Button
              onPress={() => {
                haptics.medium();
                setOnboardingModalOpen(false);
                router.push(ROUTES.PATIENT.ONBOARDING as never);
              }}
              className="w-full bg-primary rounded-xl h-11 flex-row items-center justify-center"
            >
              <ButtonText className="text-sm font-bold text-primary-foreground">
                Lengkapi Profil Sekarang
              </ButtonText>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onPress={() => setOnboardingModalOpen(false)}
              className="w-full border-border/80 rounded-xl h-11"
            >
              <ButtonText className="text-sm font-semibold text-foreground">
                Nanti Saja
              </ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Verifikasi Identitas Gate Modal (when KYC NOT verified yet) */}
      <Modal isOpen={kycModalOpen} onClose={() => setKycModalOpen(false)}>
        <ModalBackdrop />
        <ModalContent className="w-full max-w-[420px] p-5 rounded-3xl bg-card border border-border/80">
          <ModalHeader className="pb-3 border-b border-border/70">
            <HStack space="sm" className="items-center">
              <Box className="w-10 h-10 rounded-xl bg-primary/10 items-center justify-center">
                <ShieldCheck size={22} color="#4A3B6B" />
              </Box>
              <VStack className="flex-1">
                <Heading size="md" bold className="text-foreground">
                  Verifikasi Identitas
                </Heading>
                <Text size="sm" className="text-muted-foreground font-medium">
                  Keamanan Rekam Medis
                </Text>
              </VStack>
              <ModalCloseButton />
            </HStack>
          </ModalHeader>
          <ModalBody className="py-4">
            <VStack space="sm">
              <Text size="sm" className="text-foreground leading-relaxed">
                Hasil triase klinis dan pencocokan psikolog hanya dapat diproses untuk akun yang telah berstatus <Text bold className="text-primary">VERIFIED</Text>.
              </Text>
              <Box className="bg-muted p-3.5 rounded-2xl border border-border/60">
                <Text size="sm" className="text-muted-foreground leading-relaxed">
                  Verifikasi e-KTP dan pindai wajah berlangsung sekitar 3 menit untuk melindungi privasi rekam medismu.
                </Text>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter className="flex-col gap-2 pt-3 border-t border-border/70">
            <Button
              onPress={handleLaunchDidit}
              disabled={isKycLaunching}
              className="w-full bg-primary rounded-xl h-11 flex-row items-center justify-center"
            >
              {isKycLaunching ? (
                <ButtonSpinner color="#FFFFFF" />
              ) : (
                <ButtonText className="text-sm font-bold text-primary-foreground">
                  Mulai Verifikasi Sekarang
                </ButtonText>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onPress={() => setKycModalOpen(false)}
              className="w-full border-border/80 rounded-xl h-11"
            >
              <ButtonText className="text-sm font-semibold text-foreground">
                Nanti Saja
              </ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </SafeAreaView>
  );
}
