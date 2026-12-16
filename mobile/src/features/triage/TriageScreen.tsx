import { ActivityIndicator } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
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
} from "@/components/ui";
import { TriageIntroStep, TriageQuestionStep, TriageReviewStep, TriageSuccessStep } from "@/components/patient/triage";
import { CrisisHelpModal } from "@/components/modals";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { useTriageForm } from "./useTriageForm";

export default function TriageScreen() {
  const { mode, step } = useLocalSearchParams<{ mode?: string; step?: string }>();
  if (mode === "assessment") {
    return <Redirect href={ROUTES.PATIENT.SELF_SCREENING} />;
  }
  return <ConsultationTriage emergency={step === "emergency"} />;
}

function ConsultationTriage({ emergency }: { emergency: boolean }) {
  const {
    restriction, router, isFetching, refetch, activeQuestions, totalQuestions, reviewStepNumber,
    optionLabels, currentStep, setCurrentStep, handleStartQuestions, formReady, submittedTriageId, kycModalOpen,
    setKycModalOpen, onboardingModalOpen, setOnboardingModalOpen, isKycLaunching,
    emergencyModalOpen, setEmergencyModalOpen, exitModalOpen, setExitModalOpen,
    submitTriageMutation, handleSelectOption, handleLaunchDidit, handleBackToDashboard,
    handleSubmitTriage, reviewAnswerLabels, currentQuestion, selectedLabel,
  } = useTriageForm({emergency});

  if (restriction && !emergencyModalOpen && !submittedTriageId) {
    return <Redirect href={ROUTES.PATIENT.DASHBOARD} />;
  }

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
              onStart={handleStartQuestions}
              onCancel={handleBackToDashboard}
              onOpenEmergency={() => setEmergencyModalOpen(true)}
            />
          )}

          {currentStep > 0 && !formReady && !submittedTriageId && (
            <VStack className="items-center py-20 gap-3">
              {isFetching ? <ActivityIndicator size="large" color="#4A3B6B" /> : (
                <>
                  <Text>Pertanyaan belum bisa dimuat.</Text>
                  <Button onPress={() => void refetch()}><ButtonText>Coba lagi</ButtonText></Button>
                </>
              )}
              <Button variant="outline" onPress={handleBackToDashboard}><ButtonText>Kembali</ButtonText></Button>
            </VStack>
          )}

          {formReady && !submittedTriageId && currentQuestion && (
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
          {formReady && !submittedTriageId && currentStep === reviewStepNumber && (
            <TriageReviewStep
              questions={activeQuestions}
              answers={reviewAnswerLabels}
              isSubmitting={submitTriageMutation.isPending}
              onEditQuestion={(stepNum) => { if (!submitTriageMutation.isPending) setCurrentStep(stepNum); }}
              onBack={() => { if (!submitTriageMutation.isPending) setCurrentStep(totalQuestions); }}
              onSubmit={handleSubmitTriage}
            />
          )}

          {/* SCREEN 27: Jawaban Triase Diterima */}
          {submittedTriageId && (
            <TriageSuccessStep
              onGoToMatching={() => router.replace({
                pathname: ROUTES.PATIENT.MATCHING,
                params: { triageId: submittedTriageId },
              })}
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
          router.replace(ROUTES.PATIENT.DASHBOARD as never);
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
              Jawabanmu belum dikirim. Kamu dapat kembali dan mengisi pertanyaan kapan saja.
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
                router.replace(ROUTES.PATIENT.DASHBOARD as never);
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
                Verifikasi identitasmu agar kami bisa mulai mencari praktisi.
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
