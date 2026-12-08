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
import { ErrorState, LoadingState } from "@/components/common";

export interface PractitionerEarningsViewProps {
  availableAmount?: string;
  pendingAmount?: string;
  lockedAmount?: string;
  paidAmount?: string;
  bankStatusLabel?: string;
  taxStatusLabel?: string;
  payoutAgreed?: boolean | null;
  onOpenBankAccount: () => void;
  onOpenTaxProfile: () => void;
  onOpenPayoutHistory: () => void;
  isLoading?: boolean;
  hasError?: boolean;
  hasData?: boolean;
  onRetry?: () => void;
}

export function PractitionerEarningsView({
  availableAmount = "—",
  pendingAmount = "—",
  lockedAmount = "—",
  paidAmount = "—",
  bankStatusLabel = "Belum diatur ›",
  taxStatusLabel = "Belum dilengkapi ›",
  payoutAgreed = null,
  onOpenBankAccount,
  onOpenTaxProfile,
  onOpenPayoutHistory,
  isLoading = false,
  hasError = false,
  hasData = false,
  onRetry,
}: PractitionerEarningsViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 18, paddingBottom: 110 }}
      showsVerticalScrollIndicator={false}
    >
      <VStack space="xs" className="pt-2">
        <Heading size="2xl" bold className="text-foreground">
          Pendapatan
        </Heading>
        <Text size="sm" className="text-muted-foreground">
          Pantau dari sesi sampai uang masuk.
        </Text>
      </VStack>

      {isLoading && !hasData ? (
        <LoadingState
          label="Memuat ringkasan pendapatan"
          description="Mengambil saldo terbaru dari server."
        />
      ) : hasError && !hasData ? (
        <ErrorState
          errorLabel="Ringkasan pendapatan belum tersedia"
          description="Periksa koneksi lalu coba lagi."
          onRetry={onRetry}
        />
      ) : hasError ? (
        <ErrorState
          errorLabel="Ringkasan belum berhasil diperbarui"
          description="Data terakhir tetap ditampilkan. Coba muat ulang."
          onRetry={onRetry}
        />
      ) : null}

      {/* Available Balance Card */}
      <Card className="border-2 border-foreground rounded-2xl p-4 bg-card gap-1">
        <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider">
          SALDO TERSEDIA
        </Text>
        <Heading size="3xl" bold className="text-foreground my-1">
          {availableAmount}
        </Heading>
        <Text size="sm" className="text-muted-foreground">
          Saldo yang tersedia untuk proses pencairan sesuai status server.
        </Text>
      </Card>

      {/* Earnings Ledger Summary */}
      <VStack space="xs">
        <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
          DARI MANA UANGNYA SEKARANG
        </Heading>
        <Box className="border border-border rounded-2xl bg-card overflow-hidden">
          <HStack className="justify-between items-center p-3.5">
            <VStack space="xs" className="flex-1 pr-2">
              <Text size="sm" bold className="text-foreground">Menunggu</Text>
              <Text size="sm" className="text-muted-foreground">
                Belum tersedia untuk pencairan
              </Text>
            </VStack>
            <Text size="sm" bold className="text-foreground">
              {pendingAmount}
            </Text>
          </HStack>

          <Box className="border-t border-dashed border-border" />

          <HStack className="justify-between items-center p-3.5">
            <VStack space="xs" className="flex-1 pr-2">
              <Text size="sm" bold className="text-foreground">
                Dikunci
              </Text>
              <Text size="sm" className="text-muted-foreground">
                Ditahan sesuai status ledger
              </Text>
            </VStack>
            <Text size="sm" bold className="text-foreground">
              {lockedAmount}
            </Text>
          </HStack>

          <Box className="border-t border-dashed border-border" />

          <HStack className="justify-between items-center p-3.5">
            <VStack space="xs" className="flex-1 pr-2">
              <Text size="sm" bold className="text-foreground">
                Tersedia
              </Text>
              <Text size="sm" className="text-muted-foreground">
                Siap masuk jadwal pencairan
              </Text>
            </VStack>
            <Text size="sm" bold className="text-foreground">
              {availableAmount}
            </Text>
          </HStack>

          <Box className="border-t border-dashed border-border" />

          <HStack className="justify-between items-center p-3.5">
            <VStack space="xs" className="flex-1 pr-2">
              <Text size="sm" bold className="text-foreground">
                Sudah dibayar
              </Text>
              <Text size="sm" className="text-muted-foreground">
                Sudah ditransfer sistem keuangan
              </Text>
            </VStack>
            <Text size="sm" bold className="text-foreground">
              {paidAmount}
            </Text>
          </HStack>
        </Box>
      </VStack>

      {/* Syarat Pencairan */}
      <VStack space="xs">
        <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
          SYARAT PENCAIRAN
        </Heading>
        <Box className="border border-border rounded-2xl bg-card overflow-hidden">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Atur rekening bank"
            onPress={onOpenBankAccount}
            className="flex-row items-center justify-between p-4 min-h-[56px] active:bg-muted/50"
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
            className="flex-row items-center justify-between p-4 min-h-[56px] active:bg-muted/50"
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
            className="flex-row items-center justify-between p-4 min-h-[56px] active:bg-muted/50"
          >
            <Text size="sm" bold className="text-foreground">
              Persetujuan pencairan
            </Text>
            <Text size="sm" bold className="text-foreground">
              {payoutAgreed === true
                ? "✓ Disetujui"
                : payoutAgreed === false
                  ? "Belum disetujui"
                  : "Status belum dikonfirmasi"}
            </Text>
          </Pressable>
        </Box>
      </VStack>

      {/* Link: Riwayat Pencairan */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Buka riwayat pencairan"
        onPress={onOpenPayoutHistory}
        className="flex-row items-center justify-between p-4 border border-border rounded-2xl bg-card min-h-[56px] active:bg-muted"
      >
        <Text size="sm" bold className="text-foreground">
          Riwayat pencairan
        </Text>
        <ChevronRight size={18} color="#262130" />
      </Pressable>

      {/* Policy Notice */}
      <Box className="border border-dashed border-border rounded-2xl p-3.5 bg-muted/40">
        <Text size="sm" className="text-foreground leading-relaxed">
          Pencairan diproses otomatis oleh sistem keuangan SeraPhany sesuai jadwal. Tidak ada tombol cairkan di aplikasi.
        </Text>
      </Box>
    </ScrollView>
  );
}
