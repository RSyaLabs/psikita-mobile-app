import { ChevronRight, Lock, Bell, User } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import { Text, Card, VStack, HStack, Pressable } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import type { usePatientAccount } from "./usePatientAccount";

export function AccountSettings({ router, patientEmail }: Pick<ReturnType<typeof usePatientAccount>, "patientEmail"> & {
  router: Pick<ReturnType<typeof usePatientAccount>["router"], "push">;
}) {
  return (
    <Card className="bg-white rounded-2xl p-4 border border-[#EBE7E0] shadow-xs mb-4">
      <VStack space="xs">
        <Text
          size="sm"
          bold
          className="text-[#75618E] uppercase tracking-wider mb-2"
        >
          PENGATURAN AKUN
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ubah profil dan data medis"
          accessibilityHint={patientEmail}
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.EDIT_PROFILE);
          }}
          className="min-h-[48px] py-3 flex-row items-center justify-between active:opacity-80"
        >
          <HStack space="md" className="items-center flex-1 pr-2">
            <AppIcon icon={User} size={20} tone="primary" />
            <VStack className="flex-1 min-w-0">
              <Text size="sm" className="font-semibold text-[#262130]">Ubah profil</Text>
              {!!patientEmail && (
                <Text size="sm" className="text-muted-foreground mt-0.5">{patientEmail}</Text>
              )}
            </VStack>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>

        <Pressable
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.SECURITY as any);
          }}
          className="py-3 flex-row items-center justify-between border-t border-[#EBE7E0] active:opacity-80"
        >
          <HStack space="md" className="items-center">
            <AppIcon icon={Lock} size={20} tone="primary" />
            <Text size="sm" className="font-semibold text-[#262130]">
              Kata sandi & keamanan
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>

        <Pressable
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.NOTIFICATIONS as any);
          }}
          className="py-3 flex-row items-center justify-between border-t border-[#EBE7E0] active:opacity-80"
        >
          <HStack space="md" className="items-center">
            <AppIcon icon={Bell} size={20} tone="primary" />
            <Text size="sm" className="font-semibold text-[#262130]">
              Notifikasi
            </Text>
          </HStack>
          <AppIcon icon={ChevronRight} size={18} tone="muted" />
        </Pressable>
      </VStack>
    </Card>
  );
}
