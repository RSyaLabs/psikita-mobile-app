import React from "react";
import { ArrowLeft, ChevronRight } from "lucide-react-native";
import { Box, HStack, VStack, Heading, Text, Pressable } from "@/components/ui";
import { haptics } from "@/utils/haptics";

export interface ChatHeaderBarProps {
  practitionerName?: string;
  timeRemaining?: string;
  statusText?: string;
  onBack: () => void;
  onOpenOvertime?: () => void;
}

export function ChatHeaderBar({
  practitionerName = "Praktisi",
  timeRemaining = "--:--",
  statusText,
  onBack,
  onOpenOvertime,
}: ChatHeaderBarProps) {
  return (
    <Box className="bg-card px-4 py-3 border-b border-border">
      <HStack space="sm" className="items-center justify-between">
        {/* Left: Back & Practitioner Details */}
        <HStack space="sm" className="items-center flex-1 min-w-0">
          <Pressable
            onPress={() => {
              haptics.light();
              onBack();
            }}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke Beranda"
            className="w-11 h-11 items-center justify-center -ml-2 rounded-xl active:bg-muted"
          >
            <ArrowLeft size={24} color="#262130" />
          </Pressable>

          {/* Practitioner Avatar */}
          <Box className="w-10 h-10 rounded-full border-[1.5px] border-dashed border-[#75618E] bg-muted items-center justify-center flex-shrink-0">
            <Text className="text-sm font-bold text-primary">
              {practitionerName.charAt(0)}
            </Text>
          </Box>

          {/* Practitioner Name & Session Timer Pill */}
          <VStack className="flex-1 min-w-0 justify-center">
            <Heading
              size="sm"
              bold
              numberOfLines={1}
              className="text-foreground text-base leading-tight"
            >
              {practitionerName}
            </Heading>
            {onOpenOvertime ? (
              <Pressable
                onPress={() => {
                  haptics.selection();
                  onOpenOvertime();
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Perpanjang Sesi"
                className="min-h-[36px] flex-row items-center gap-1 py-1 active:opacity-70"
              >
                <Text numberOfLines={1} className="text-sm text-[#75618E] font-medium flex-shrink">
                  {statusText ?? `Sesi berlangsung · sisa ${timeRemaining}`}
                </Text>
                <ChevronRight size={14} color="#75618E" />
              </Pressable>
            ) : (
              <Text numberOfLines={1} className="text-sm text-[#75618E] font-medium mt-0.5">
                {statusText ?? `Sesi berlangsung · sisa ${timeRemaining}`}
              </Text>
            )}
          </VStack>
        </HStack>
      </HStack>
    </Box>
  );
}
