import { CommunityHelp } from "./CommunityHelp";
import React from "react";
import { Box, Text, Heading, VStack, Pressable, ScrollView, Button, ButtonText } from "@/components/ui";
import { MessageSquare, RefreshCw } from "lucide-react-native";
import { haptics } from "@/utils/haptics";

interface CommunityEmptyViewProps {
  isError?: boolean;
  onRetry?: () => void;
  onOpenCrisis: () => void;
  onCreatePost: () => void;
}

export function CommunityEmptyView({
  isError = false,
  onRetry,
  onOpenCrisis,
  onCreatePost,
}: CommunityEmptyViewProps) {
  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 132 }}
      showsVerticalScrollIndicator={false}
    >
      <VStack space="md" className="max-w-[640px] w-full self-center">
        {/* Header (Screen 63 · FD7) */}
        <VStack space="xs" className="pt-2">
          <Heading size="xl" bold className="text-foreground text-2xl">
            Komunitas
          </Heading>
          <CommunityHelp onPress={onOpenCrisis} />
        </VStack>

        {/* Empty State Center Card */}
        <VStack className="items-center justify-center text-center mt-12 gap-3.5 px-4">
          <Box className="w-[72px] height-[72px] h-[72px] rounded-full border-[2.5px] border-dashed border-[#555555] items-center justify-center bg-card">
            <MessageSquare size={32} color="#75618E" />
          </Box>

          <Heading size="lg" bold className="text-foreground text-xl text-center mt-2">
            {isError ? "Posting belum dapat dimuat" : "Belum ada posting"}
          </Heading>

          {!isError && (
            <>
              <Text size="sm" className="text-sm text-muted-foreground text-center max-w-[280px]">
                Jadilah yang pertama membuka percakapan.
              </Text>

              <Button
                size="lg"
                onPress={() => {
                  haptics.medium();
                  onCreatePost();
                }}
                className="min-h-[52px] rounded-xl bg-primary w-full mt-4"
              >
                <ButtonText className="text-base font-semibold text-white">
                  Buat Posting Pertama
                </ButtonText>
              </Button>
            </>
          )}
        </VStack>

        {isError && (
          <Box className="mt-4">
            {onRetry && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Muat ulang posting"
                onPress={() => {
                  haptics.selection();
                  onRetry();
                }}
                className="min-h-[48px] flex-row items-center justify-center gap-2 border border-primary rounded-xl px-5"
              >
                <RefreshCw size={14} color="#4A3B6B" />
                <Text size="sm" bold className="text-sm font-semibold text-primary">
                  Coba Lagi
                </Text>
              </Pressable>
            )}
          </Box>
        )}
      </VStack>
    </ScrollView>
  );
}
