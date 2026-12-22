import { ClipboardCheck, MessageSquare, ChevronRight } from "lucide-react-native";
import { Box, Text, HStack, VStack, Pressable } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import { ROUTES } from "@/constants/routes";
import { haptics } from "@/utils/haptics";
import type { useDashboard } from "./useDashboard";

const actions = [
  {
    title: "Tes mandiri",
    description: "Cek kondisi Anda tanpa memulai konsultasi.",
    icon: ClipboardCheck,
    route: ROUTES.PATIENT.SELF_SCREENING,
  },
  {
    title: "Komunitas",
    description: "Baca dan bagikan cerita.",
    icon: MessageSquare,
    route: ROUTES.PATIENT.COMMUNITY,
  },
] as const;

export function ExploreActions({ router }: { router: Pick<ReturnType<typeof useDashboard>["router"], "push"> }) {
  return (
    <VStack space="sm">
      <Box className="rounded-2xl border border-border bg-card overflow-hidden">
        {actions.map(({ title, description, icon, route }, index) => (
          <Pressable
            key={route}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityHint={description}
            onPress={() => {
              haptics.light();
              router.push(route);
            }}
            className={`min-h-[64px] p-4 active:bg-muted ${index ? "border-t border-border" : ""}`}
          >
            <HStack space="md" className="items-center">
              <Box className="w-10 h-10 items-center justify-center rounded-xl bg-primary/10">
                <AppIcon icon={icon} tone="primary" />
              </Box>
              <VStack className="flex-1 gap-1">
                <Text bold className="text-foreground">{title}</Text>
                <Text size="sm" className="text-muted-foreground">{description}</Text>
              </VStack>
              <AppIcon icon={ChevronRight} tone="muted" size={18} />
            </HStack>
          </Pressable>
        ))}
      </Box>
    </VStack>
  );
}
