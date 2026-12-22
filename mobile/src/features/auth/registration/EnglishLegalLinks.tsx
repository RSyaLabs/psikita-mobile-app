import { useState } from "react";
import { Pressable, Text, VStack } from "@/components/ui";
import { WEB_BASE_URL } from "@/api/client";

export function EnglishLegalLinks({ openUrl }: { openUrl: (url: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <VStack className="items-center">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(value => !value)}
        className="min-h-[48px] justify-center px-3"
      >
        <Text size="sm" className="text-muted-foreground underline">
          {expanded ? "Hide English links" : "Terms & privacy in English"}
        </Text>
      </Pressable>
      {expanded && (
        <>
          <Pressable accessibilityRole="link" className="min-h-[48px] justify-center px-3"
            onPress={() => openUrl(`${WEB_BASE_URL}/en/terms-of-service`)}>
            <Text className="text-primary underline">Terms of Service</Text>
          </Pressable>
          <Pressable accessibilityRole="link" className="min-h-[48px] justify-center px-3"
            onPress={() => openUrl(`${WEB_BASE_URL}/en/privacy-policy`)}>
            <Text className="text-primary underline">Privacy Policy</Text>
          </Pressable>
        </>
      )}
    </VStack>
  );
}
