import { ApiError } from "@/api/response";
import { patientRegistration } from "@/features/profile/patient/contact";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { useToast, Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { useMyVerificationStatus, useStartDiditVerification, useCreatePatientProfile } from "@/hooks/useApiQueries";
import { useAuth } from "@/hooks/useAuth";
import { launchDiditVerification } from "@/services/didit-kyc";
import { registrationIdentity } from "@/features/onboarding/verifiedIdentity";

export function usePatientOnboarding() {
  const router = useRouter();
  const toast = useToast();
  const { signOut } = useAuth();
  const {
    data: kycStatus,
    refetch: refetchKyc,
    isRefetching: isKycRefetching,
  } = useMyVerificationStatus();

  const startKycMutation = useStartDiditVerification();
  const createProfileMutation = useCreatePatientProfile();

  const verifiedIdentity = registrationIdentity(kycStatus);
  const isVerified = Boolean(verifiedIdentity);

  const [gender, setGender] = useState<"MALE" | "FEMALE">();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const submitting = React.useRef(false);
  const [medicalRecordNumber, setMedicalRecordNumber] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const handleStartDidit = async () => {
    haptics.selection();
    try {
      const session = await startKycMutation.mutateAsync();
      await launchDiditVerification(session, {
        onApproved: () => {
          void refetchKyc().then(result => {
            if (!result.isError && registrationIdentity(result.data)) haptics.success();
          });
        },
        onCompleted: () => {
          refetchKyc();
        },
        onCancelled: () => {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Verifikasi Dibatalkan</ToastTitle>
                <ToastDescription>
                  Proses verifikasi belum selesai. Silakan coba kembali kapan saja.
                </ToastDescription>
              </Toast>
            ),
          });
        },
        onFallbackUrlLaunched: () => {
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="info">
                <ToastTitle>Verifikasi Identitas</ToastTitle>
                <ToastDescription>
                  Membuka portal verifikasi identitas untuk menyelesaikan validasi akun Anda.
                </ToastDescription>
              </Toast>
            ),
          });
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
      const message =
        actionErrorMessage(err, "Gagal memulai sesi verifikasi. Silakan coba lagi.");
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Kendala Memulai Verifikasi</ToastTitle>
            <ToastDescription>{message}</ToastDescription>
          </Toast>
        ),
      });
    }
  };

  const handleRefreshStatus = async () => {
    haptics.light();
    await refetchKyc();
  };

  const handleSubmitProfile = async () => {
    setErrorMsg(null);
    haptics.medium();

    if (submitting.current) return;
    const payload = patientRegistration.safeParse({
      firstName: verifiedIdentity?.firstName,
      lastName: verifiedIdentity?.lastName,
      birthDate: verifiedIdentity?.birthDate?.split("T")[0],
      nik: verifiedIdentity?.nik,
      gender, phoneNumber, address, medicalRecordNumber,
    });
    if (!isVerified || !payload.success) {
      const issue = !payload.success && payload.error.issues[0];
      const field = issue && issue.path[0];
      if (!isVerified || !issue || ["nik", "firstName", "lastName", "birthDate"].includes(String(field))) {
        setErrorMsg("Data identitas belum lengkap. Periksa kembali hasil verifikasi e-KTP.");
      } else {
        setErrorMsg(field === "gender" ? "Pilih jenis kelamin." : issue.message);
      }
      haptics.error();
      return;
    }
    submitting.current = true;
    try {
      await createProfileMutation.mutateAsync(payload.data);
      haptics.success();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="success">
            <ToastTitle>Profil Pasien Berhasil Dibuat</ToastTitle>
            <ToastDescription>
              Selamat datang di SeraPhany.
            </ToastDescription>
          </Toast>
        ),
      });

      router.replace(ROUTES.PATIENT.DASHBOARD);
    } catch (err: unknown) {
      haptics.error();
      const requiredCoverage = err instanceof ApiError && err.statusCode === 422 &&
        (!payload.data.medicalRecordNumber || !payload.data.healthInsuranceId);
      setErrorMsg(requiredCoverage
        ? "Profil belum dapat dibuat. Jika Anda mendaftar tanpa nomor rekam medis atau BPJS, hubungi bantuan."
        : actionErrorMessage(err, "Gagal membuat profil pasien. Silakan coba lagi."));
    } finally {
      submitting.current = false;
    }
  };

  const handleSignOut = async () => {
    haptics.medium();
    await signOut();
    router.replace(ROUTES.AUTH.LOGIN);
  };

  return {
    router,
    kycStatus,
    isKycRefetching,
    startKycMutation,
    createProfileMutation,
    isVerified,
    verifiedIdentity,
    gender,
    setGender,
    phoneNumber,
    setPhoneNumber,
    address,
    setAddress,
    medicalRecordNumber, setMedicalRecordNumber,
    errorMsg,
    handleStartDidit,
    handleRefreshStatus,
    handleSubmitProfile,
    handleSignOut,
  };
}
