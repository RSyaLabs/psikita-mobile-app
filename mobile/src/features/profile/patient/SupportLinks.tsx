import { HelpCircle, MessageSquare, Shield, ChevronRight } from "lucide-react-native";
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
          BANTUAN & LEGAL
        </Text>
        <Pressable
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.HELP as any);
          }}
          className="py-3 flex-row items-center justify-between active:opacity-80"
        >
          <HStack space="md" className="items-center">
            <AppIcon icon={HelpCircle} size={20} tone="primary" />
            <Text size="sm" className="font-semibold text-[#262130]">
              Pusat bantuan & FAQ
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>

        <Pressable
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.HELP as any);
          }}
          className="py-3 flex-row items-center justify-between border-t border-[#EBE7E0] active:opacity-80"
        >
          <HStack space="md" className="items-center">
            <AppIcon icon={MessageSquare} size={20} tone="primary" />
            <Text size="sm" className="font-semibold text-[#262130]">
              Hubungi Tim Support
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>

        <Pressable
          onPress={() => {
            haptics.light();
            setShowPrivacyModal(true);
          }}
          className="py-3 flex-row items-center justify-between border-t border-[#EBE7E0] active:opacity-80"
        >
          <HStack space="md" className="items-center">
            <AppIcon icon={Shield} size={20} tone="primary" />
            <Text size="sm" className="font-semibold text-[#262130]">
              Kebijakan Privasi & Syarat Layanan
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>
      </VStack>
    </Card>
  );
}
