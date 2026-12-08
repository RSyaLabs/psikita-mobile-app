import React from "react";
import {
  Box,
  HStack,
  Heading,
  Pressable,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";
import { ArrowLeft } from "lucide-react-native";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";

export interface PayoutHistoryItem {
  id: string;
  period: string;
  amount: string;
  statusText: string;
  badgeText: string;
  status: "PAID" | "PROCESSING" | "VOID";
  kindLabel: string;
  referenceNumber: string;
  createdAtText: string;
  releaseAtText: string;
}

export interface PayoutHistoryListViewProps {
  items?: PayoutHistoryItem[];
  onSelectPayout: (item: PayoutHistoryItem) => void;
  onOpenBankSettings?: () => void;
  onOpenHelp?: () => void;
  onBack: () => void;
  isLoading?: boolean;
  hasError?: boolean;
  hasData?: boolean;
  onRetry?: () => void;
}

export function PayoutHistoryListView({
  items = [],
  onSelectPayout,
  onOpenBankSettings,
  onOpenHelp,
  onBack,
  isLoading = false,
  hasError = false,
  hasData = true,
  onRetry,
}: PayoutHistoryListViewProps) {
  return (
    <Box className="flex-1 bg-background">
      {/* Header */}
      <HStack className="items-center px-4 py-3 border-b border-border bg-card gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={onBack}
          className="w-11 h-11 items-center justify-center -ml-2"
        >
          <ArrowLeft size={22} color="#262130" />
        </Pressable>
        <Heading size="md" bold className="text-foreground">
          Riwayat transaksi pendapatan
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1 px-5 py-4"
        contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Payout History List */}
        {isLoading && !hasData ? (
          <LoadingState
            label="Memuat transaksi pendapatan"
            description="Mengambil data ledger dari server."
          />
        ) : hasError && !hasData ? (
          <ErrorState
            errorLabel="Transaksi pendapatan belum tersedia"
            description="Coba lagi saat koneksi kembali tersedia."
            onRetry={onRetry}
          />
        ) : items.length === 0 ? (
          <EmptyState
            label="Belum ada transaksi pendapatan"
            description="Transaksi sesi dan penyesuaian akan muncul setelah tercatat oleh sistem keuangan."
          />
        ) : (
          <Box className="border border-border rounded-2xl bg-card overflow-hidden">
            {items.map((item, idx) => (
              <React.Fragment key={item.id}>
                {idx > 0 && <Box className="border-t border-dashed border-border" />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Transaksi ${item.kindLabel}, ${item.period}`}
                  onPress={() => onSelectPayout(item)}
                  className="flex-row items-center justify-between p-4 min-h-[72px] active:bg-muted/50"
                >
                  <VStack space="xs" className="flex-1 pr-3">
                    <Text size="sm" bold className="text-foreground">
                      {item.kindLabel}
                    </Text>
                    <Text size="sm" className="text-muted-foreground">
                      {item.statusText} · {item.period}
                    </Text>
                  </VStack>

                  <VStack space="xs" className="items-end">
                    <Text size="sm" bold className="text-foreground">
                      {item.amount}
                    </Text>
                    <Text
                      size="sm"
                      className={
                        item.status === "VOID"
                          ? "text-muted-foreground"
                          : "text-foreground"
                      }
                    >
                      {item.badgeText}
                    </Text>
                  </VStack>
                </Pressable>
              </React.Fragment>
            ))}
          </Box>
        )}

        {hasError && hasData ? (
          <ErrorState
            errorLabel="Data transaksi belum berhasil diperbarui"
            description="Data terakhir tetap ditampilkan. Coba muat ulang."
            onRetry={onRetry}
          />
        ) : null}

        {/* Info Box 1 */}
        <Box className="border border-dashed border-border rounded-xl p-3.5 bg-muted/30">
          <Text size="sm" className="text-foreground leading-relaxed">
            Daftar ini menampilkan transaksi pendapatan. Pencairan berjalan otomatis sesuai jadwal; jika gagal, perbarui{" "}
            <Text
              size="sm"
              bold
              className="text-foreground underline"
              onPress={onOpenBankSettings}
            >
              rekening bank
            </Text>{" "}
            dan sistem mencoba lagi.
          </Text>
        </Box>

        {/* Info Box 2 */}
        <Box className="border border-dashed border-border rounded-xl p-3.5 bg-muted/30">
          <Text size="sm" className="text-muted-foreground leading-relaxed">
            Status dan jadwal pencairan dari sistem keuangan. Tidak ada tombol cairkan.
          </Text>
        </Box>

        {/* Help Link */}
        {onOpenHelp && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pertanyaan tentang transaksi"
            onPress={onOpenHelp}
            className="min-h-[44px] items-center justify-center mt-auto"
          >
            <Text size="sm" bold className="text-foreground">
              Ada pertanyaan tentang transaksi?
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </Box>
  );
}
