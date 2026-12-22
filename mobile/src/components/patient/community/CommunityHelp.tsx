import { Pressable, Text } from "@/components/ui";

export function CommunityHelp({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      className="min-h-[48px] justify-center self-start active:opacity-70">
      <Text size="sm" bold className="text-primary underline">Bantuan segera</Text>
    </Pressable>
  );
}
