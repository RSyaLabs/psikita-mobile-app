import React, { useRef } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { PersonalDataView } from "@/components/patient/account";
import { LoadingState, ErrorState } from "@/components/common/AsyncState";
import { usePatientProfile, useUpdatePatientProfile, useMyAvatar } from "@/hooks/useApiQueries";
import { useAuth } from "@/hooks/useAuth";
import { ROUTES } from "@/constants/routes";
import { safeNavigateBack } from "@/utils/navigation";
import { phoneSchema, samePhone } from "@/features/profile/patient/contact";
import { haptics } from "@/utils/haptics";

export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const query = usePatientProfile();
  const profile = query.data;
  const avatar = useMyAvatar();
  const update = useUpdatePatientProfile();
  const busy = useRef(false);
  const back = () => safeNavigateBack(router, ROUTES.PATIENT.PROFILE);

  if (query.isLoading) return <LoadingState label="Memuat data diri" fullScreen onBack={back} />;
  if (!profile?.id) return <ErrorState label="Profil belum tersedia" onRetry={() => void query.refetch()} fullScreen onBack={back} />;

  const save = async ({ phone }: { phone: string }) => {
    if (busy.current) return;
    const normalized = phoneSchema.safeParse(phone);
    if (!normalized.success) {
      Alert.alert("Periksa nomor telepon", "Masukkan nomor ponsel Indonesia yang valid.");
      return;
    }
    if (samePhone(normalized.data, profile.phoneNumber)) return back();
    busy.current = true;
    try {
      await update.mutateAsync({ patientId: profile.id, dto: { phoneNumber: normalized.data } });
      haptics.success();
      back();
    } catch {
      haptics.error();
      Alert.alert("Profil belum tersimpan", "Periksa nomor telepon dan koneksi, lalu coba lagi.");
    } finally {
      busy.current = false;
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "bottom"]}>
      <PersonalDataView
        key={profile.id}
        initialData={{
          fullName: profile.fullName,
          email: user?.email || "",
          phone: profile.phoneNumber,
          birthDate: profile.birthDate?.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, "$3/$2/$1"),
        }}
        avatarUrl={avatar.data?.avatarUrl}
        isSaving={update.isPending}
        onBack={back}
        onCancel={back}
        onSave={save}
      />
    </SafeAreaView>
  );
}
