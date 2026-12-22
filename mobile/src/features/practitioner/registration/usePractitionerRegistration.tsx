import { useAuth } from "@/hooks/useAuth";
import { actionErrorMessage } from "@/utils/action-error-message";
import { Toast, ToastTitle, ToastDescription } from "@/components/ui";
import { ROUTES } from "@/constants";
import { haptics } from "@/utils/haptics";
import { practitionerRegisterSchema } from "@/utils/validation";
import { useRegistrationForm } from "./useRegistrationForm";

export function usePractitionerRegistration() {
  const { setAppRole } = useAuth();
  const {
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
  } = useRegistrationForm();
  const handleSubmit = () => {
    haptics.medium();

    if (!gender || registerMutation.isPending) return;
    const firstName = verifiedIdentity?.firstName?.trim();
    const lastName = verifiedIdentity?.lastName?.trim();
    const verifiedDate = verifiedIdentity?.birthDate?.slice(0, 10);
    const verifiedNik = verifiedIdentity?.nik?.trim();
    if (!isVerified || !firstName || !lastName || !verifiedDate || !verifiedNik) {
      setStep(1);
      toast.show({ placement: "top", render: ({ id }) => (
        <Toast nativeID={id} action="error"><ToastTitle>Periksa kembali verifikasi e-KTP.</ToastTitle></Toast>
      ) });
      return;
    }
    const credentials = practitionerRegisterSchema.shape;
    if (
      (practitionerType === "PSYCHIATRIST" && !credentials.strNumber.safeParse(strNumber.trim()).success) ||
      !credentials.sippNumber.safeParse(sippNumber.trim()).success
    ) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Periksa nomor izin praktik</ToastTitle>
            <ToastDescription>
              {practitionerType === "PSYCHIATRIST" ? "Periksa nomor STR dan SIP Anda." : "Periksa nomor SIPP Anda."}
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }

    if (!agreedToEthic) {
      haptics.error();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="error">
            <ToastTitle>Persetujuan Diperlukan</ToastTitle>
            <ToastDescription>
              Centang pernyataan kebenaran data dan etika profesi terlebih dahulu.
            </ToastDescription>
          </Toast>
        ),
      });
      return;
    }

    const cleanNpwp = npwp.replace(/[^\d]/g, "");

    if (existingPractitioner?.id) {
      haptics.medium();
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={id} action="info">
            <ToastTitle>Pengajuan Sudah Terdaftar</ToastTitle>
            <ToastDescription>
              Mengalihkan ke profil praktisi untuk memeriksa status pengajuan Anda.
            </ToastDescription>
          </Toast>
        ),
      });
      setAppRole?.("practitioner");
      router.replace(ROUTES.PRACTITIONER.PROFILE as any);
      return;
    }

    registerMutation.mutate(
      {
        fullNameWithTitle: fullName.trim(),
        firstName,
        lastName,
        birthDate: verifiedDate + "T00:00:00.000Z",
        gender,
        type: practitionerType,
        ...(practitionerType === "PSYCHIATRIST"
          ? { strNumber: strNumber.trim(), sipNumber: sippNumber.trim() }
          : { sippNumber: sippNumber.trim() }),
        nik: verifiedNik,
        taxIdentificationNumber: cleanNpwp,
        educationHistory: almamater.trim() ? [{
          institution: almamater.trim(),
          degree: degree.trim(),
          major: selectedSpecialty,
          graduationYear: Number(graduationYear),
        }] : [],
        practiceExperiences: [],
      },
      {
        onSuccess: () => {
          haptics.success();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="success">
                <ToastTitle>Pengajuan Verifikasi Terkirim</ToastTitle>
                <ToastDescription>
                  Pengajuan Anda sudah diterima. Periksa statusnya di profil.
                </ToastDescription>
              </Toast>
            ),
          });
          router.push(ROUTES.PRACTITIONER.DASHBOARD);
        },
        onError: (err: unknown) => {
          haptics.error();
          toast.show({
            placement: "top",
            render: ({ id }) => (
              <Toast nativeID={id} action="error">
                <ToastTitle>Pendaftaran Praktisi Gagal</ToastTitle>
                <ToastDescription>
                  {actionErrorMessage(err, "Periksa kembali kelengkapan data pendaftaran Anda.")}
                </ToastDescription>
              </Toast>
            ),
          });
        },
      },
    );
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
    isVerified,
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
    handleSubmit,
  };
}
