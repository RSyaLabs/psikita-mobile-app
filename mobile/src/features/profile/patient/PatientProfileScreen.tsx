import { Animated } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogOut, ChevronRight, Stethoscope, ArrowLeftRight } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Box, Text, Card, VStack, HStack, Pressable } from "@/components/ui";
import { PatientPrivacyModal } from "@/components/modals";
import { AppIcon } from "@/components/common/AppIcon";
import { PatientTabBar } from "@/components/navigation/PatientTabBar";
import { StartVerification } from "./StartVerification";
import { VerificationPending } from "./VerificationPending";
import { VerificationApproved } from "./VerificationApproved";
import { VerificationRejected } from "./VerificationRejected";
import { ProfileHeader } from "./ProfileHeader";
import { IdentityCard } from "./IdentityCard";
import { AccountSettings } from "./AccountSettings";
import { SupportLinks } from "./SupportLinks";
import { usePatientAccount } from "./usePatientAccount";

export default function ProfileScreen() {
  const model = usePatientAccount();
  const {
    router,
    kycView,
    showPrivacyModal,
    setShowPrivacyModal,
    scrollY,
    handleSignOut,
    canSwitchToPractitioner,
    handleSwitchToPractitioner,
  } = model;

  if (kycView === "start") {
    return (
      <StartVerification {...model} />
    );
  }

  // =========================================================================
  // Screen 17: KY4 · Hasil: sedang ditinjau
  // =========================================================================
  if (kycView === "reviewing") {
    return (
      <VerificationPending {...model} />
    );
  }

  // =========================================================================
  // Screen 18: KY5 · Hasil: terverifikasi
  // =========================================================================
  if (kycView === "verified") {
    return (
      <VerificationApproved {...model} />
    );
  }

  // =========================================================================
  // Screen 19: KY6 · Hasil: ditolak
  // =========================================================================
  if (kycView === "rejected") {
    return (
      <VerificationRejected {...model} />
    );
  }


  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]" edges={["top", "left", "right"]}>
      {/* Collapsible Fold-on-Scroll Profile Header */}
      <ProfileHeader {...model} />

      <Animated.ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 150 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
      >
        <Box>
          {/* KYC Identity Verification Card (Wireframe Parity) */}
          <IdentityCard {...model} />

          {/* Group Pengaturan Akun */}
          <AccountSettings {...model} />

          {/* Group Kemitraan */}
          <Card className="bg-white rounded-2xl p-4 border border-[#EBE7E0] shadow-xs mb-4">
            <VStack space="xs">
              <Text
                size="sm"
                bold
                className="text-[#75618E] uppercase tracking-wider mb-2"
              >
                KEMITRAAN
              </Text>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  if (canSwitchToPractitioner) {
                    handleSwitchToPractitioner();
                  } else {
                    router.push(ROUTES.PRACTITIONER.REGISTER);
                  }
                }}
                className="py-3 flex-row items-center justify-between active:opacity-80"
              >
                <HStack space="md" className="items-center flex-1 pr-2">
                  <AppIcon icon={canSwitchToPractitioner ? ArrowLeftRight : Stethoscope} size={20} tone="primary" />
                  <VStack space="xs" className="flex-1">
                    <Text size="sm" className="font-semibold text-[#262130]">
                      {canSwitchToPractitioner
                        ? "Beralih ke tampilan praktisi"
                        : "Daftar sebagai Mitra Praktisi"}
                    </Text>
                    <Text size="sm" className="text-[#75618E]">
                      {canSwitchToPractitioner
                        ? "Satu akun, dua peran"
                        : "Psikolog Klinis atau Psikiater"}
                    </Text>
                  </VStack>
                </HStack>
                <AppIcon icon={ChevronRight} size={18} tone="muted" />
              </Pressable>
            </VStack>
          </Card>

          {/* Group Bantuan & Legal */}
          <SupportLinks {...model} />

          {/* Logout */}
          <Card className="bg-white rounded-2xl p-4 border border-[#EBE7E0] shadow-xs mb-4">
            <Pressable
              onPress={handleSignOut}
              className="flex-row items-center gap-3 active:opacity-80"
            >
              <AppIcon icon={LogOut} size={20} tone="destructive" />
              <Text size="sm" bold className="text-rose-600">
                Keluar Akun
              </Text>
            </Pressable>
          </Card>
        </Box>
      </Animated.ScrollView>

      {/* Persistent Bottom Tab Bar */}
      <PatientTabBar activeTab="akun" />

      {/* Modals */}
      <PatientPrivacyModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />
    </SafeAreaView>
  );
}
