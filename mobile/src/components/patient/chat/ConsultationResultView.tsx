import React from "react";
import { ArrowLeft, ChevronRight, AlertCircle } from "lucide-react-native";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Pressable,
  Button,
  ButtonText,
  ScrollView,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";

interface ConsultationResultViewProps {
  dateLabel?: string;
  practitionerName?: string;
  doctorNotes?: string;
  documents?: React.ReactNode;
  followUpDeadline?: string;
  showFollowUpSection?: boolean;
  onBack: () => void;
  onViewFollowUpDetail?: () => void;
  onSelectFollowUpSchedule?: () => void;
  onOpenCrisisHelp?: () => void;
}

export function ConsultationResultView({
  dateLabel = "-",
  practitionerName = "Praktisi",
  doctorNotes = "Belum ada saran dari praktisi.",
  documents,
  followUpDeadline = "-",
  showFollowUpSection = true,
  onBack,
  onViewFollowUpDetail,
  onSelectFollowUpSchedule,
  onOpenCrisisHelp,
}: ConsultationResultViewProps) {
  return (
    <Box className="flex-1 bg-background max-w-[640px] md:max-w-[720px] self-center w-full">
      {/* Header */}
      <Box className="px-5 pt-4 pb-3 border-b border-border bg-card">
        <HStack space="sm" className="items-center">
          <Pressable
            onPress={() => {
              haptics.light();
              onBack();
            }}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            className="w-11 h-11 items-center justify-center -ml-2 rounded-xl active:bg-muted"
          >
            <ArrowLeft size={22} color="#262130" />
          </Pressable>
          <Heading size="md" bold className="text-foreground text-lg">
            Hasil konsultasi
          </Heading>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ paddingVertical: 20, gap: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Title & Date */}
        <VStack space="xs">
          <Heading className="text-2xl font-bold text-foreground">
            Ringkasan sesi Anda
          </Heading>
          <Text className="text-sm font-medium text-muted-foreground">
            {dateLabel} · {practitionerName}
          </Text>
        </VStack>

        <Box className="border border-border rounded-2xl p-4 bg-card">
          <VStack space="xs">
            <Text className="text-sm font-bold tracking-wider text-muted-foreground uppercase">
              SARAN DARI PRAKTISI
            </Text>
            <Text className="text-justify text-[15px] text-foreground leading-relaxed mt-1">
              {doctorNotes}
            </Text>
          </VStack>
        </Box>

        {documents}
        {showFollowUpSection && (
          <Box className="border-[2.5px] border-primary rounded-2xl p-5 bg-card">
            <VStack space="xs">
              <Heading size="md" bold className="text-foreground text-lg">
                Praktisi menyarankan sesi lanjutan
              </Heading>
              <Text className="text-sm text-muted-foreground leading-relaxed mt-1">
                {followUpDeadline && followUpDeadline !== "-"
                  ? `Dengan praktisi yang sama. Jadwal bisa dipesan sampai ${followUpDeadline}.`
                  : "Dengan praktisi yang sama. Pilih jadwal sesi lanjutan bila disarankan."}
              </Text>

              {onViewFollowUpDetail && (
                <Pressable
                  onPress={() => {
                    haptics.selection();
                    onViewFollowUpDetail();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Lihat detail rekomendasi"
                  className="min-h-[44px] flex-row items-center py-1 active:opacity-70"
                >
                  <Text className="text-[15px] font-semibold text-primary">
                    Lihat detail rekomendasi
                  </Text>
                  <ChevronRight size={16} color="#4A3B6B" />
                </Pressable>
              )}

              <Button
                size="lg"
                onPress={() => {
                  haptics.selection();
                  onSelectFollowUpSchedule?.();
                }}
                className="mt-3 w-full h-[52px] bg-primary rounded-xl items-center justify-center active:opacity-90"
                accessibilityRole="button"
                accessibilityLabel="Pilih Jadwal Lanjutan"
              >
                <ButtonText className="text-primary-foreground font-semibold text-base">
                  Pilih Jadwal Lanjutan
                </ButtonText>
              </Button>
            </VStack>
          </Box>
        )}

        {/* Emergency Disclaimer & Help Link */}
        <VStack space="xs" className="pt-2 pb-6">
          <Pressable
            onPress={() => {
              haptics.selection();
              onOpenCrisisHelp?.();
            }}
            accessibilityRole="button"
            accessibilityLabel="Merasa memburuk? Lihat bantuan segera"
            className="min-h-[44px] flex-row items-center gap-2 py-1 active:opacity-70"
          >
            <AlertCircle size={18} color="#4A3B6B" />
            <Text className="text-sm font-semibold text-primary">
              Merasa memburuk? Lihat bantuan segera
            </Text>
          </Pressable>
          <Text className="text-sm text-muted-foreground leading-relaxed">
            Hasil ini bukan pengganti penanganan darurat.
          </Text>
        </VStack>
      </ScrollView>
    </Box>
  );
}
