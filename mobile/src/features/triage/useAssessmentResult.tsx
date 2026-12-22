import { actionErrorMessage } from "@/utils/action-error-message";
import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useToast, Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { useTriageAssessment, useMyVerificationStatus, useStartDiditVerification } from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { isAssessmentResult } from "@/clinical/assessment";
import { ROUTES } from "@/constants";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";

export function useAssessmentResult() {
  const router = useRouter();
  const toast = useToast();
  const { triageId } = useLocalSearchParams<{
    triageId?: string;
  }>();
  const normalizedTriageId = Array.isArray(triageId) ? triageId[0] : triageId;

  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [isKycLaunching, setIsKycLaunching] = useState(false);

  const { data: kycStatus, refetch: refetchKyc } = useMyVerificationStatus();
  const startKycMutation = useStartDiditVerification();

  const isVerified =
    kycStatus?.status === "VERIFIED" || kycStatus?.status === "APPROVED";

  const assessmentQuery = useTriageAssessment(normalizedTriageId);
  const result = assessmentQuery.isSuccess && isAssessmentResult(assessmentQuery.data) &&
    assessmentQuery.data.id === normalizedTriageId
    ? assessmentQuery.data
    : undefined;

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
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="success">
                <ToastTitle>Verifikasi Berhasil</ToastTitle>
                <ToastDescription>
                  Identitas resmi Anda telah terverifikasi. Melanjutkan ke antrean pencocokan praktisi...
                </ToastDescription>
              </Toast>
            ),
          });
          router.push({
            pathname: ROUTES.PATIENT.MATCHING,
            params: normalizedTriageId
              ? { triageId: normalizedTriageId }
              : undefined,
          } as never);
        },
        onCompleted: () => {
          refetchKyc();
        },
        onFallbackUrlLaunched: () => {
          setKycModalOpen(false);
        },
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
      const msg =
        actionErrorMessage(err, "Gagal memulai sesi verifikasi identitas.");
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

  const handleBack = () => {
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
  };

  const handleAction = () => {
    haptics.medium();
    if (!result) return;
    if (!isVerified) {
      setKycModalOpen(true);
      return;
    }
    router.push({ pathname: ROUTES.PATIENT.MATCHING, params: { triageId: result.id } });
  };

  return {
    normalizedTriageId,
    kycModalOpen,
    setKycModalOpen,
    isKycLaunching,
    assessmentQuery,
    result,
    handleLaunchDidit,
    handleBack,
    handleHistory: () => router.replace(ROUTES.PATIENT.SELF_SCREENING),
    handleAction,
  };
}
