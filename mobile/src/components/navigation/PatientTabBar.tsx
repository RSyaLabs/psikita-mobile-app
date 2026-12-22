import React from "react";
import { useRouter } from "expo-router";
import { Home, Calendar, MessageSquare, User } from "lucide-react-native";
import { Box, HStack, Text, Pressable } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import { PatientTab } from "@/types";
import { ROUTES } from "@/constants";

interface PatientTabBarProps {
  activeTab: PatientTab;
}

const PATIENT_TABS = [
  {
    id: "beranda" as PatientTab,
    label: "Beranda",
    route: ROUTES.PATIENT.DASHBOARD,
    icon: Home,
  },
  {
    id: "sesi" as PatientTab,
    label: "Sesi",
    route: ROUTES.PATIENT.HISTORY,
    icon: Calendar,
  },
  {
    id: "feed" as PatientTab,
    label: "Komunitas",
    route: ROUTES.PATIENT.COMMUNITY,
    icon: MessageSquare,
  },
  {
    id: "akun" as PatientTab,
    label: "Akun",
    route: ROUTES.PATIENT.PROFILE,
    icon: User,
  },
] as const;

export const PatientTabBar = React.memo(function PatientTabBar({
  activeTab,
}: PatientTabBarProps) {
  const router = useRouter();

  return (
    <Box pointerEvents="box-none" className="absolute bottom-4 left-0 right-0 items-center px-4 z-50">
      <HStack
        space="xs"
        accessibilityRole="tablist"
        className="w-full max-w-[480px] md:max-w-[540px] bg-card rounded-[24px] p-2 border border-border items-center justify-around shadow-md"
      >
        {PATIENT_TABS.map((tab) => {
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
              className={`flex-1 py-2 items-center justify-center rounded-[16px] ${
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
                className={`text-sm text-center mt-1 ${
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
