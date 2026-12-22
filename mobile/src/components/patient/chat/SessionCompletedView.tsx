import React from "react";
import { CircleAlert, FileCheck2, Clock3, WifiOff, Search } from "lucide-react-native";
import { AppIcon } from "@/components/common/AppIcon";
import { ScrollView } from "react-native";
import { Button, ButtonText, Heading, Text, VStack } from "@/components/ui";

interface SessionCompletedViewProps {
  onBackToHome: () => void;
  onOpenHistory: () => void;
  onViewResult?: () => void;
  isResultReady?: boolean;
  unavailable?: boolean;
  missingSession?: boolean;
  loading?: boolean;
  offline?: boolean;
  onRetry?: () => void;
}

export function SessionCompletedView({
  onBackToHome, onOpenHistory, onViewResult, isResultReady,
  unavailable, missingSession, loading, offline, onRetry,
}: SessionCompletedViewProps) {
  const ready = !missingSession && isResultReady && onViewResult;
  const retry = !missingSession && !ready && !offline && !loading && unavailable && onRetry;
  const [title, description] = missingSession
    ? ["Sesi tidak ditemukan", ""]
    : ready
      ? ["Hasil siap dibaca", ""]
      : offline
        ? ["Koneksi terputus", "Kami akan mencoba lagi saat Anda terhubung."]
        : loading
          ? ["Memeriksa hasil…", ""]
          : unavailable
            ? ["Hasil belum bisa dimuat", ""]
            : ["Hasil sedang disusun", "Lihat hasilnya nanti di menu Sesi."];

  const icon = missingSession ? Search : ready ? FileCheck2 : offline ? WifiOff
    : unavailable && !loading ? CircleAlert : Clock3;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={{ flexGrow: 1 }}>
      <VStack space="xl" className="flex-1 justify-center w-full max-w-[640px] self-center px-6 py-8">
        <VStack space="md" className="items-center">
          <VStack className="w-16 h-16 bg-primary/10 rounded-full items-center justify-center">
            <AppIcon icon={icon} size={32} tone="primary" />
          </VStack>
          {!missingSession && <Text bold className="text-primary">Sesi selesai</Text>}
          <Heading accessibilityLiveRegion="polite" size="2xl" className="text-foreground text-center">{title}</Heading>
          {!!description && <Text className="text-muted-foreground text-center">{description}</Text>}
        </VStack>
        <VStack space="sm">
          <Button size="lg" className="h-auto min-h-[48px] py-3 rounded-xl bg-primary"
            onPress={ready || retry || onOpenHistory}>
            <ButtonText className="text-white">{ready ? "Lihat hasil konsultasi" : retry ? "Coba lagi" : "Buka daftar sesi"}</ButtonText>
          </Button>
          {retry && (
            <Button variant="outline" onPress={onOpenHistory} className="min-h-[48px] rounded-xl">
              <ButtonText className="text-primary">Buka daftar sesi</ButtonText>
            </Button>
          )}
          <Button variant="link" onPress={onBackToHome} className="min-h-[48px]">
            <ButtonText className="text-primary">Kembali ke Beranda</ButtonText>
          </Button>
        </VStack>
      </VStack>
    </ScrollView>
  );
}
