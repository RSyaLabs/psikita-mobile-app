import React from "react";
import {
  Box,
  Card,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";
import { ChevronRight } from "lucide-react-native";

interface PractitionerEarningsViewProps {
  transferredAmount?: string;
  recordedAmount?: string;
  withheldAmount?: string;
  eligibleAmount?: string;
  loading?: boolean;
  onRetry?: () => void;
  bankStatusLabel?: string;
  taxStatusLabel?: string;
  payoutAgreed?: boolean;
  onOpenBankAccount: () => void;
  onOpenTaxProfile: () => void;
  onOpenPayoutHistory: () => void;
}

export function PractitionerEarningsView({
  transferredAmount = "—",
  recordedAmount = "—",
  withheldAmount = "—",
  eligibleAmount = "—",
  loading = false,
  onRetry,
  bankStatusLabel = "Belum diatur ›",
  taxStatusLabel = "Belum dilengkapi ›",
  payoutAgreed = false,
  onOpenBankAccount,
  onOpenTaxProfile,
  onOpenPayoutHistory,
}: PractitionerEarningsViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 18, paddingBottom: 140 }}
      showsVerticalScrollIndicator={false}
    >
      <Heading size="2xl" bold className="text-foreground">Pendapatan</Heading>
      <Card className="border border-border rounded-2xl p-4 bg-card gap-2">
        {loading || onRetry ? (
          <VStack space="sm">
            <Text accessibilityLiveRegion="polite" className="text-foreground">
              {loading ? "Memuat pendapatan…" : "Pendapatan belum bisa dimuat."}
            </Text>
            {!loading && onRetry && (
              <Pressable accessibilityRole="button" onPress={onRetry}
                className="min-h-[48px] justify-center">
                <Text bold className="text-primary">Coba lagi</Text>
              </Pressable>
            )}
          </VStack>
        ) : (
          <>
            <Text size="sm" bold className="text-muted-foreground">Sudah ditransfer</Text>
            <Heading size="2xl" bold className="text-foreground">{transferredAmount}</Heading>
            <Text size="sm" className="text-muted-foreground">
              Pencairan diproses otomatis sesuai jadwal.
            </Text>
          </>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Buka riwayat pencairan"
          onPress={onOpenPayoutHistory}
          className="flex-row items-center justify-between border-t border-border min-h-[48px] active:bg-muted">
          <Text bold className="text-primary">Riwayat pencairan</Text>
          <ChevronRight size={18} color="#4A3B6B" />
        </Pressable>
      </Card>

      {!loading && !onRetry && (
        <VStack space="sm">
          <Heading size="md" bold className="text-foreground">Rincian pendapatan</Heading>
          <Box className="border border-border rounded-2xl bg-card overflow-hidden">
            {[
              ["Pendapatan kotor", recordedAmount],
              ["Ditahan", withheldAmount],
              ["Siap dijadwalkan untuk pencairan", eligibleAmount],
            ].map(([label, amount], index) => (
              <HStack key={label} className={`flex-wrap items-center justify-between gap-2 p-4 ${index ? "border-t border-border" : ""}`}>
                <Text size="sm" className="text-foreground">{label}</Text>
                <Text bold className="text-foreground">{amount}</Text>
              </HStack>
            ))}
          </Box>
        </VStack>
      )}

      {/* Syarat Pencairan */}
      <VStack space="xs">
        <Heading size="md" bold className="text-foreground">
          Syarat pencairan
        </Heading>
        <Box className="border border-border rounded-2xl bg-card overflow-hidden">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Atur rekening bank"
            onPress={onOpenBankAccount}
            className="flex-row flex-wrap items-center justify-between gap-2 p-4 min-h-[56px] active:bg-muted/50"
          >
            <Text size="sm" bold className="text-foreground">
              Rekening bank
            </Text>
            <Text size="sm" bold className="text-foreground">
              {bankStatusLabel}
            </Text>
          </Pressable>

          <Box className="border-t border-dashed border-border" />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Atur profil pajak"
            onPress={onOpenTaxProfile}
            className="flex-row flex-wrap items-center justify-between gap-2 p-4 min-h-[56px] active:bg-muted/50"
          >
            <Text size="sm" bold className="text-foreground">
              Profil pajak
            </Text>
            <Text size="sm" bold className="text-foreground">
              {taxStatusLabel}
            </Text>
          </Pressable>

          <Box className="border-t border-dashed border-border" />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Persetujuan pencairan"
            onPress={onOpenTaxProfile}
            className="flex-row flex-wrap items-center justify-between gap-2 p-4 min-h-[56px] gap-2 active:bg-muted/50"
          >
            <Text size="sm" bold className="text-foreground flex-1 pr-2">
              Persetujuan pencairan
            </Text>
            <Text size="sm" bold className="text-primary flex-shrink">
              {payoutAgreed ? "✓ Disetujui" : "Tinjau persetujuan ›"}
            </Text>
          </Pressable>
        </Box>
      </VStack>

    </ScrollView>
  );
}
