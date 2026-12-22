import React from "react";
import {
  Box,
  Button,
  ButtonText,
  Card,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";
import { ArrowLeft, WifiOff } from "lucide-react-native";

interface SessionDisconnectedViewProps {
  patientName?: string;
  remainingTime?: string;
  onReconnect: () => void;
  onHelp?: () => void;
  onBack: () => void;
}

export function SessionDisconnectedView({
  patientName = "Pasien Sesi",
  remainingTime = "—",
  onReconnect,
  onHelp,
  onBack,
}: SessionDisconnectedViewProps) {
  return (
    <Box className="flex-1 bg-background">
      {/* Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={onBack}
          className="w-12 h-12 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <VStack space="xs" className="flex-1">
          <Heading size="sm" bold className="text-foreground">
            {patientName}
          </Heading>
          <Text size="sm" className="text-muted-foreground">
            Sisa waktu tetap berjalan: {remainingTime}
          </Text>
        </VStack>
      </HStack>

      <ScrollView
        className="flex-1 px-4 py-3"
        contentContainerStyle={{ gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Disconnection Alert */}
        <Card className="border border-border rounded-2xl p-4 bg-card gap-2">
          <HStack className="items-center gap-2">
            <WifiOff size={20} color="#262130" />
            <Heading size="sm" bold className="text-foreground">
              Koneksi terputus
            </Heading>
          </HStack>
          <Text size="sm" className="text-muted-foreground leading-relaxed">
            Periksa koneksi internet Anda, lalu sambungkan kembali untuk melanjutkan percakapan.
          </Text>
        </Card>

      </ScrollView>

      {/* Recovery actions */}
      <VStack className="p-4 border-t border-border bg-card gap-3">
        <Button
          className="h-[52px] bg-primary rounded-xl"
          onPress={onReconnect}
        >
          <ButtonText className="text-primary-foreground font-semibold">
            Sambungkan kembali
          </ButtonText>
        </Button>

        {onHelp && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Butuh bantuan"
            onPress={onHelp}
            className="min-h-[44px] items-center justify-center"
          >
            <Text size="sm" bold className="text-foreground">
              Butuh bantuan?
            </Text>
          </Pressable>
        )}
      </VStack>
    </Box>
  );
}
