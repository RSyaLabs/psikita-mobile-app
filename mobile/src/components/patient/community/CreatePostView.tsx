import React, { useState } from "react";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  ScrollView,
  Button,
  ButtonText,
} from "@/components/ui";
import { TextInput } from "react-native";
import { ChevronLeft, AlertTriangle } from "lucide-react-native";
import { haptics } from "@/utils/haptics";

interface CreatePostViewProps {
  isSubmitting?: boolean;
  submissionError?: string | null;
  onBack: () => void;
  onSubmit: (data: { type: "EXPERIENCE" | "EDUCATION"; content: string }) => void;
  onOpenCrisis: () => void;
}

export function CreatePostView({
  isSubmitting = false,
  submissionError = null,
  onBack,
  onSubmit,
  onOpenCrisis,
}: CreatePostViewProps) {
  const [selectedType, setSelectedType] = useState<"EXPERIENCE" | "EDUCATION">("EXPERIENCE");
  const [content, setContent] = useState("");

  const handleSubmit = () => {
    if (!content.trim() || isSubmitting) {
      haptics.error();
      return;
    }
    haptics.medium();
    onSubmit({
      type: selectedType,
      content: content.trim().slice(0, 280),
    });
  };

  return (
    <VStack className="flex-1 bg-background">
      {/* Top Header */}
      <HStack className="items-center gap-2 px-5 pt-3 pb-2 border-b border-border bg-card">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Batal buat posting"
          onPress={() => {
            haptics.light();
            onBack();
          }}
          className="w-10 h-10 rounded-full border border-border items-center justify-center active:bg-muted"
        >
          <ChevronLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground text-lg">
          Buat posting
        </Heading>
      </HStack>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="md" className="max-w-[640px] w-full self-center gap-4">
          {/* Jenis Posting Section */}
          <VStack space="xs" className="gap-2">
            <Text size="sm" bold className="text-foreground text-sm font-bold">
              Jenis posting
            </Text>

            <HStack className="gap-2 flex-wrap">
              {(["EXPERIENCE", "EDUCATION"] as const).map(type => {
                const selected = selectedType === type;
                return (
                  <Pressable key={type} accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => { haptics.selection(); setSelectedType(type); }}
                    className={`min-h-[48px] min-w-[128px] flex-1 items-center justify-center rounded-xl border px-2 ${selected ? "border-primary bg-primary" : "border-border bg-card"}`}>
                    <Text bold size="sm" className={selected ? "text-white" : "text-foreground"}>
                      {type === "EXPERIENCE" ? "Pengalaman" : "Edukasi"}
                    </Text>
                  </Pressable>
                );
              })}
            </HStack>
          </VStack>

          {/* Isi Posting Textarea */}
          <VStack space="xs" className="gap-1.5">
            <Text size="sm" bold className="text-foreground text-sm font-semibold">
              Isi posting
            </Text>
            <Box className="border-[1.5px] border-border rounded-xl p-3 bg-card min-h-[160px]">
              <TextInput
                value={content}
                onChangeText={setContent}
                placeholder="Tulis di sini…"
                placeholderTextColor="#75618E"
                multiline
                numberOfLines={7}
                maxLength={280}
                style={{ textAlignVertical: "top", fontSize: 15, color: "#262130", minHeight: 140 }}
              />
            </Box>
            <Text size="sm" className="text-sm text-muted-foreground text-right pr-1">
              {content.length} / 280
            </Text>
          </VStack>

          <Text size="sm" className="text-muted-foreground">
            Jangan bagikan data pribadi atau medis.
          </Text>

          {/* Emergency Crisis Notice Box */}
          <Box className="py-1">
            <Text size="sm" className="text-sm text-foreground leading-relaxed">
              Posting tidak langsung dibaca.{" "}
              <Text
                size="sm"
                bold
                onPress={() => {
                  haptics.medium();
                  onOpenCrisis();
                }}
                className="text-sm font-bold text-foreground underline"
              >
                Lihat bantuan segera
              </Text>
            </Text>
          </Box>

          {/* Error Banner Fallback */}
          {submissionError && (
            <Box className="border-[1.5px] border-dashed border-red-500 rounded-xl p-3.5 bg-red-50/50 flex-row items-center gap-2">
              <AlertTriangle size={18} color="#EF4444" />
              <Text size="sm" className="text-sm text-red-700 leading-relaxed flex-1">
                Posting belum terkirim. Coba lagi.
              </Text>
            </Box>
          )}

          {/* Action CTAs */}
          <VStack space="xs" className="gap-2 pt-4">
            <Button
              size="lg"
              disabled={!content.trim() || isSubmitting}
              onPress={handleSubmit}
              className={`min-h-[52px] rounded-xl ${
                content.trim() ? "bg-primary" : "bg-muted"
              }`}
            >
              <ButtonText className="text-base font-semibold text-white">
                {isSubmitting ? "Mengirim..." : "Kirim Posting"}
              </ButtonText>
            </Button>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Batal"
              onPress={() => {
                haptics.light();
                onBack();
              }}
              className="min-h-[48px] items-center justify-center rounded-xl"
            >
              <Text size="sm" bold className="text-sm font-semibold text-foreground">
                Batal
              </Text>
            </Pressable>
          </VStack>
        </VStack>
      </ScrollView>
    </VStack>
  );
}
