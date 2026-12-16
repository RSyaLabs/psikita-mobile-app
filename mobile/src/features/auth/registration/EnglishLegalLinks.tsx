import { HStack, Text, VStack } from "@/components/ui";
import { WEB_BASE_URL } from "@/api/client";

export function EnglishLegalLinks({ openUrl }: { openUrl: (url: string) => void }) {
  return (
    <VStack
      space="sm"
      className="w-full max-w-[440px] md:max-w-[480px] self-center items-center border-t border-dashed border-[#D6CFC7] pt-5 mt-8"
    >
      <HStack space="sm" className="items-center flex-wrap justify-center">
        <Text className="text-sm text-muted-foreground">English:</Text>
        <Text
          onPress={() => openUrl(`${WEB_BASE_URL}/en/terms-of-service`)}
          className="text-sm text-muted-foreground underline"
        >
          Terms of Service
        </Text>
        <Text className="text-sm text-muted-foreground">•</Text>
        <Text
          onPress={() => openUrl(`${WEB_BASE_URL}/en/privacy-policy`)}
          className="text-sm text-muted-foreground underline"
        >
          Privacy Policy
        </Text>
      </HStack>
    </VStack>
  );
}
