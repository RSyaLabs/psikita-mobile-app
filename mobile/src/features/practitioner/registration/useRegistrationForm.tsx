import { actionErrorMessage } from "@/utils/action-error-message";
import { useState, useEffect, useMemo } from "react";
import type { PractitionerType } from "@/constants/enums";
import { useRouter } from "expo-router";
import { useToast, Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { ROUTES } from "@/constants";
import {
  useRegisterPractitioner,
  useMyVerificationStatus,
  useStartDiditVerification,
  usePractitionerProfile,
} from "@/hooks/useApiQueries";
import { launchDiditVerification } from "@/services/didit-kyc";
import { useAuth } from "@/hooks/useAuth";
import { haptics } from "@/utils/haptics";
import { registrationIdentity } from "@/features/onboarding/verifiedIdentity";

export function useRegistrationForm() {
  const router = useRouter();
  const toast = useToast();
  const { isAuthenticated, homeRoute } = useAuth();
  const registerFallbackRoute =
    isAuthenticated && homeRoute ? homeRoute : ROUTES.AUTH.LOGIN;
  const registerMutation = useRegisterPractitioner();
  const startKycMutation = useStartDiditVerification();

  const {
    data: kycStatus,
    refetch: refetchKyc,
    isRefetching: isKycRefetching,
  } = useMyVerificationStatus();
  const { data: existingPractitioner } = usePractitionerProfile();
  const verifiedIdentity = useMemo(() => registrationIdentity(kycStatus), [kycStatus]);
  const isVerified = Boolean(verifiedIdentity);

  const [step, setStep] = useState<1 | 2>(1);
  const [degree, setDegree] = useState("");
  const [graduationYear, setGraduationYear] = useState("");

  // Form Fields
  const [practitionerType, setPractitionerType] = useState<
    PractitionerType
  >("PSYCHOLOGIST");
  const [fullName, setFullName] = useState("");
  const [nik, setNik] = useState("");
  const [almamater, setAlmamater] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE">();
  const [npwp, setNpwp] = useState("");
  const [selectedSpecialty, setSelectedSpecialty] = useState("");

  useEffect(() => {
    if (verifiedIdentity?.nik) {
      setNik(verifiedIdentity.nik);
    }
    if (verifiedIdentity?.fullName && !fullName) {
      setFullName(verifiedIdentity.fullName);
    }
    if (verifiedIdentity?.birthDate) {
      setBirthDate(verifiedIdentity.birthDate.split("T")[0]);
    }
  }, [verifiedIdentity, fullName]);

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
          void refetchKyc();
        },
        onError: (err) => {
          haptics.error();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="error">
                <ToastTitle>Kendala Verifikasi e-KTP</ToastTitle>
                <ToastDescription>{actionErrorMessage(err, "Verifikasi identitas belum bisa dimulai. Silakan coba lagi.")}</ToastDescription>
              </Toast>
            ),
          });
        },
      });
    } catch (err: unknown) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Gagal Memulai Verifikasi</ToastTitle>
            <ToastDescription>
              {actionErrorMessage(err, "Gagal memulai verifikasi identitas.")}
            </ToastDescription>
          </Toast>
        ),
      });
    }
  };

  // Step 2 Fields
  const [strNumber, setStrNumber] = useState("");
  const [sippNumber, setSippNumber] = useState("");
  const [agreedToEthic, setAgreedToEthic] = useState(false);

  const handleSelectType = (type: PractitionerType) => {
    haptics.selection();
    setPractitionerType(type);
    if (type !== practitionerType) {
      setSelectedSpecialty("");
      setStrNumber("");
      setSippNumber("");
      setAgreedToEthic(false);
    }
  };

  const handleNextStep1 = () => {
    // haptics.error() is a no-op on web, so a blocked step must also
    // surface visible text or the user gets a live button that does nothing.
    if (!isVerified || !verifiedIdentity?.firstName?.trim() || !verifiedIdentity?.lastName?.trim() || !fullName.trim() || !nik.trim() || !gender) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Lengkapi data identitas</ToastTitle>
            <ToastDescription>
              Selesaikan verifikasi identitas, lalu lengkapi nama dan jenis kelamin.
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }
    if (nik.trim().length !== 16) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>NIK tidak valid</ToastTitle>
            <ToastDescription>
              NIK harus 16 digit sesuai e-KTP.
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }
    const cleanNpwp = npwp.replace(/[^\d]/g, "");
    if (!birthDate.trim() || !/^\d{4}-\d{2}-\d{2}/.test(birthDate.trim())) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Tanggal lahir tidak valid</ToastTitle>
            <ToastDescription>
              Masukkan tanggal lahir dengan format YYYY-MM-DD (contoh: 1990-05-14).
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }
    if (cleanNpwp.length < 15) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>NPWP wajib diisi</ToastTitle>
            <ToastDescription>
              Masukkan minimal 15 digit nomor NPWP aktif Anda.
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }
    const hasEducation = Boolean(almamater.trim() || degree.trim() || graduationYear.trim());
    if (!selectedSpecialty || (hasEducation && (!almamater.trim() || !degree.trim() ||
        !/^\d{4}$/.test(graduationYear) || Number(graduationYear) > new Date().getFullYear() ||
        Number(graduationYear) <= Number(birthDate.slice(0, 4))))) {
      toast.show({ render: ({ id }) => (
        <Toast nativeID={id} action="error">
          <ToastTitle>{!selectedSpecialty ? "Pilih bidang keahlian." :
            "Lengkapi institusi, gelar, dan tahun lulus yang valid atau kosongkan ketiganya."}</ToastTitle>
        </Toast>
      ) });
      return;
    }
    setStep(2);
  };

  return {
    router,
    toast,
    registerFallbackRoute,
    registerMutation,
    startKycMutation,
    kycStatus,
    refetchKyc,
    isKycRefetching,
    existingPractitioner,
    isVerified,
    verifiedIdentity,
    step,
    setStep,
    degree,
    setDegree,
    graduationYear,
    setGraduationYear,
    practitionerType,
    fullName,
    setFullName,
    nik,
    setNik,
    almamater,
    setAlmamater,
    birthDate,
    setBirthDate,
    gender,
    setGender,
    npwp,
    setNpwp,
    selectedSpecialty,
    setSelectedSpecialty,
    handleStartDidit,
    strNumber,
    setStrNumber,
    sippNumber,
    setSippNumber,
    agreedToEthic,
    setAgreedToEthic,
    handleSelectType,
    handleNextStep1,
  };
}
