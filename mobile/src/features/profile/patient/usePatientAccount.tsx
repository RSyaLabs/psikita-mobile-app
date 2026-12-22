import { verificationState } from "@/features/onboarding/verificationState";
import { useExclusiveAction } from "@/features/auth/useExclusiveAction";
import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { getAuthToken } from "@/api/client";
import { practitionerService } from "@/api/practitioner.service";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert } from "react-native";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import {
  usePatientProfile,
  useMyAvatar,
  useMyVerificationStatus,
  useStartDiditVerification,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { useAuth } from "@/hooks/useAuth";
import { getPendingDisplayName, resolvePatientDisplayName } from "@/utils/profile-name";

export function usePatientAccount() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kyc?: string }>();


  const profile = usePatientProfile();
  const patient = profile.data;
  const { data: avatarData } = useMyAvatar();
  const verification = useMyVerificationStatus();
  const { data: kycStatus, refetch: refetchKyc } = verification;
  const state = verificationState(verification);
  const startKycMutation = useStartDiditVerification();
  const isKycStarting = startKycMutation.isPending;
  const isKycVerified = state === "verified";
  const pending = state === "pending";
  const kycView = !params.kyc || state === "unknown" || state === "loading" ? undefined
    : isKycVerified ? "verified"
    : pending ? "reviewing"
    : kycStatus?.status === "DECLINED" && params.kyc !== "start" ? "rejected"
    : params.kyc === "start" ? "start" : undefined;
  const { user, signOut, setAppRole } = useAuth();
  const queryClient = useQueryClient();
  const ownership = user?.serverRole === "practitioner" ? true : user?.hasPractitionerProfile;
  const profileProbe = useQuery({
    queryKey: ["practitionerOwnership", user?.id],
    enabled: false,
    queryFn: async () => practitionerService.hasPractitionerProfileForToken(await getAuthToken() ?? ""),
  });
  const hasProfile = ownership ?? profileProbe.data;
  const canSwitchToPractitioner = Boolean(hasProfile && setAppRole);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [savedDisplayName, setSavedDisplayName] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getPendingDisplayName(user?.email).then((name) => {
      if (mounted) setSavedDisplayName(name);
    });
    return () => {
      mounted = false;
    };
  }, [user?.email]);

  const patientName = resolvePatientDisplayName({
    patientFullName: patient?.fullName,
    verifiedFullName: kycStatus?.identity?.fullName,
    savedDisplayName,
    email: user?.email,
    fallback: "Akun saya",
  });
  const patientEmail = user?.email || undefined;

  const handleStartRealKyc = useExclusiveAction(async () => {
    if (state !== "new" && state !== "declined") return;
    haptics.selection();
    try {
      const session = await startKycMutation.mutateAsync();
      await launchDiditVerification(session, {
        onApproved: () => {
          haptics.success();
          refetchKyc();
          router.replace({
            pathname: ROUTES.PATIENT.PROFILE,
            params: { kyc: "verified" },
          } as any);
        },
        onCompleted: () => {
          refetchKyc();
        },
        onCancelled: () => {
          // user cancelled verification
        },
        onError: (err) => {
          haptics.error();
          Alert.alert("Kendala Verifikasi", actionErrorMessage(err, "Verifikasi identitas belum bisa dimulai. Silakan coba lagi."));
        },
      });
    } catch (err: unknown) {
      const message =
        actionErrorMessage(err, "Terjadi kesalahan saat memulai sesi verifikasi identitas. Silakan coba lagi.");
      Alert.alert("Gagal Memulai Verifikasi", message);
    }
  });

  const handleSignOut = async () => {
    haptics.medium();
    try {
      await signOut();
    } finally {
      router.replace(ROUTES.AUTH.LOGIN);
    }
  };

  // =========================================================================
  // Screen 15: KY2 · Verifikasi identitas: mulai
  // =========================================================================

  return {
    router,
    patient,
    avatarData,
    kycStatus, state,
    profileLoading: profile.isPending || profile.isFetching,
    profileError: profile.isError,
    retryStatus: () => {
      void refetchKyc();
      void profile.refetch();
    },
    isKycStarting,
    isKycVerified,
    pending,
    kycView,
    showPrivacyModal,
    setShowPrivacyModal,
    patientName,
    patientEmail,
    handleStartRealKyc,
    handleSignOut,
    canSwitchToPractitioner,
    profileUnknown: hasProfile == null,
    checkingProfile: profileProbe.isFetching,
    recheckProfile: () => void profileProbe.refetch(),
    handleSwitchToPractitioner: () => {
      if (!setAppRole) return;
      haptics.selection();
      queryClient.clear();
      setAppRole("practitioner");
      router.replace(ROUTES.PRACTITIONER.DASHBOARD as any);
    },
  };
}
