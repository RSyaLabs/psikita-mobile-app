import { SafeAreaView } from "react-native-safe-area-context";
import { LogOut } from "lucide-react-native";
import { Pressable, ScrollView } from "@/components/ui";
import { AppHeader } from "@/components/common";
import { AppIcon } from "@/components/common/AppIcon";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import { VerificationCard } from "./VerificationCard";
import { PatientDetailsForm } from "./PatientDetailsForm";
import { usePatientOnboarding } from "./usePatientOnboarding";

export default function PatientOnboardingScreen() {
  const model = usePatientOnboarding();
  const { router, handleSignOut } = model;

  return (
    <SafeAreaView className="flex-1 bg-background">
      <AppHeader
        title="Lengkapi profil pasien"
        fallbackRoute={ROUTES.PATIENT.DASHBOARD}
        onBack={() => {
          haptics.light();
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace(ROUTES.PATIENT.DASHBOARD);
          }
        }}
        rightAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keluar dari akun"
            onPress={handleSignOut}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            className="flex-row items-center p-1"
          >
            <AppIcon icon={LogOut} size={18} tone="muted" />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 48,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* KYC Verification Card */}
        <VerificationCard {...model} />

        {/* Patient Profile Form (Always visible together with Didit verification) */}
        <PatientDetailsForm {...model} />
      </ScrollView>
    </SafeAreaView>
  );
}
