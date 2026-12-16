import React from "react";
import { useRouter } from "expo-router";
import {
  LayoutDashboard,
  MessageSquare,
  Briefcase,
  Wallet,
  User,
} from "lucide-react-native";
import { HStack, Text, Pressable, Box } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import { PractitionerTab } from "@/types";
import { ROUTES } from "@/constants";

export interface PractitionerTabBarProps {
  activeTab: PractitionerTab;
}

const PRACTITIONER_TABS = [
  {
    id: "beranda" as PractitionerTab,
    label: "Beranda",
    route: ROUTES.PRACTITIONER.DASHBOARD,
    icon: LayoutDashboard,
  },
  {
    id: "sesi" as PractitionerTab,
    label: "Sesi",
    route: ROUTES.PRACTITIONER.CHAT,
    icon: MessageSquare,
  },
  {
    id: "kasus" as PractitionerTab,
    label: "Kasus",
    route: ROUTES.PRACTITIONER.WAR_ROOM,
    icon: Briefcase,
  },
  {
    id: "pendapatan" as PractitionerTab,
    label: "Pendapatan",
    route: ROUTES.PRACTITIONER.HISTORY,
    icon: Wallet,
  },
  {
    id: "akun" as PractitionerTab,
    label: "Akun",
    route: ROUTES.PRACTITIONER.PROFILE,
    icon: User,
  },
] as const;

export const PractitionerTabBar = React.memo(function PractitionerTabBar({
  activeTab,
}: PractitionerTabBarProps) {
  const router = useRouter();

  return (
    <Box pointerEvents="box-none" className="absolute bottom-4 left-0 right-0 items-center px-4 z-50">
      <HStack
        space="xs"
        accessibilityRole="tablist"
        className="w-full max-w-[480px] md:max-w-[540px] bg-card rounded-[24px] p-2 border border-border items-center justify-around shadow-md"
      >
        {PRACTITIONER_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                if (!isActive) {
                  router.replace(tab.route);
                }
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Tab ${tab.label}`}
              className={`flex-1 py-2 px-0.5 items-center justify-center rounded-[16px] ${
                isActive ? "bg-muted" : "bg-transparent"
              }`}
            >
              <AppIcon
                icon={tab.icon}
                size={22}
                tone={isActive ? "primary" : "muted"}
              />
              <Text
                size="sm"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                className={`text-sm mt-1 ${
                  isActive
                    ? "font-bold text-primary"
                    : "font-medium text-muted-foreground"
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </HStack>
    </Box>
  );
});
