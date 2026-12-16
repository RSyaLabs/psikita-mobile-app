import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect, useRef } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Animated } from "react-native";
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
import { getPendingDisplayName, isKycVerifiedStatus, resolvePatientDisplayName } from "@/utils/profile-name";

export function usePatientAccount() {
const PROFILE_HEADER_MAX_HEIGHT = 240;
const PROFILE_HEADER_MIN_HEIGHT = 76;
const PROFILE_HEADER_SCROLL_DISTANCE =
  PROFILE_HEADER_MAX_HEIGHT - PROFILE_HEADER_MIN_HEIGHT;
  const router = useRouter();
  const params = useLocalSearchParams<{ kyc?: string }>();


  const { data: patient } = usePatientProfile();
  const { data: avatarData } = useMyAvatar();
  const { data: kycStatus, refetch: refetchKyc } = useMyVerificationStatus();
  const startKycMutation = useStartDiditVerification();
  const isKycStarting = startKycMutation.isPending;
  const isKycVerified = isKycVerifiedStatus(kycStatus?.status);
  const pending = kycStatus?.status === "PENDING";
  const kycView = !params.kyc ? undefined
    : isKycVerified ? "verified"
    : pending ? "reviewing"
    : kycStatus?.status === "DECLINED" && params.kyc !== "start" ? "rejected"
    : params.kyc === "start" ? "start" : undefined;
  const { user, signOut, setAppRole } = useAuth();
  const queryClient = useQueryClient();
  const canSwitchToPractitioner = Boolean(user?.serverRole === "practitioner" && setAppRole);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [savedDisplayName, setSavedDisplayName] = useState<string | null>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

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
    fallback: "Pasien SeraPhany",
  });
  const patientEmail = user?.email || "Akun terverifikasi";

  const handleStartRealKyc = async () => {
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
  };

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
    kycStatus,
    isKycStarting,
    isKycVerified,
    pending,
    kycView,
    showPrivacyModal,
    setShowPrivacyModal,
    scrollY,
    patientName,
    patientEmail,
    handleStartRealKyc,
    handleSignOut,
    canSwitchToPractitioner,
    handleSwitchToPractitioner: () => {
      if (!setAppRole) return;
      haptics.selection();
      queryClient.clear();
      setAppRole("practitioner");
      router.replace(ROUTES.PRACTITIONER.DASHBOARD as any);
    },
    PROFILE_HEADER_MAX_HEIGHT,
    PROFILE_HEADER_MIN_HEIGHT,
    PROFILE_HEADER_SCROLL_DISTANCE,
  };
}
