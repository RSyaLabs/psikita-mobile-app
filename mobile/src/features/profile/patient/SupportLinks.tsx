import { HelpCircle, Shield, ChevronRight } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Text, Card, VStack, HStack, Pressable } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import type { usePatientAccount } from "./usePatientAccount";

export function SupportLinks({ router, setShowPrivacyModal }: Pick<ReturnType<typeof usePatientAccount>,
  "router" | "setShowPrivacyModal"
>) {
  return (
    <Card className="bg-white rounded-2xl p-4 border border-[#EBE7E0] shadow-xs mb-4">
      <VStack space="xs">
        <Text
          size="sm"
          bold
          className="text-[#75618E] uppercase tracking-wider mb-2"
        >
          BANTUAN DAN PRIVASI
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.HELP);
          }}
          className="min-h-[48px] py-3 flex-row items-center justify-between active:opacity-80"
        >
          <HStack space="md" className="flex-1 items-center pr-2">
            <AppIcon icon={HelpCircle} size={20} tone="primary" />
            <Text size="sm" className="flex-1 font-semibold text-foreground">
              Pusat bantuan dan kontak
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptics.light();
            setShowPrivacyModal(true);
          }}
          className="min-h-[48px] py-3 flex-row items-center justify-between border-t border-[#EBE7E0] active:opacity-80"
        >
          <HStack space="md" className="flex-1 items-center pr-2">
            <AppIcon icon={Shield} size={20} tone="primary" />
            <Text size="sm" className="flex-1 font-semibold text-foreground">
              Kebijakan Privasi & Syarat Layanan
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>
      </VStack>
    </Card>
  );
}
