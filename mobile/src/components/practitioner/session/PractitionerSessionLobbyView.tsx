import React, { useState } from "react";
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
import { EmptyState, ErrorState, LoadingState } from "@/components/common";

export interface LobbySessionItem {
  id: string;
  patientName: string;
  timeLabel: string;
  statusLabel: string;
  filter: "today" | "upcoming" | "completed";
  actionType: "session" | "result";
}

export interface PractitionerSessionLobbyViewProps {
  pendingResult?: {
    id: string;
    patientName: string;
    finishedTime: string;
  } | null;
  sessions?: LobbySessionItem[];
  onEnterSession: (consultationId: string) => void;
  onCompleteResult: (consultationId: string) => void;
  onViewPendingPayment?: (consultationId: string) => void;
  isLoading?: boolean;
  hasError?: boolean;
  hasData?: boolean;
  onRetry?: () => void;
}

type SessionFilter = "today" | "upcoming" | "completed";

export function PractitionerSessionLobbyView({
  pendingResult = null,
  sessions = [],
  onEnterSession,
  onCompleteResult,
  onViewPendingPayment,
  isLoading = false,
  hasError = false,
  hasData = true,
  onRetry,
}: PractitionerSessionLobbyViewProps) {
  const [filter, setFilter] = useState<SessionFilter>("today");
  const filteredSessions = sessions.filter((item) => item.filter === filter);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, paddingBottom: 120, gap: 18 }}
      showsVerticalScrollIndicator={false}
    >
      <VStack space="xs" className="pt-2">
        <Heading size="2xl" bold className="text-foreground">
          Sesi
        </Heading>
      </VStack>

      {hasError ? (
        <ErrorState
          errorLabel="Jadwal belum berhasil diperbarui"
          description={
            hasData
              ? "Data sesi terakhir tetap ditampilkan. Coba muat ulang."
              : "Periksa koneksi internet untuk memuat jadwal sesi."
          }
          onRetry={onRetry}
        />
      ) : isLoading && !hasData ? (
        <LoadingState
          label="Memuat jadwal sesi"
          description="Mengambil sesi aktif dan jadwal dari server."
        />
      ) : null}

      {/* Filter Tabs */}
      <HStack space="sm" className="gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter Hari ini"
          onPress={() => setFilter("today")}
          className={`flex-1 min-h-[44px] items-center justify-center rounded-full border-2 ${
            filter === "today"
              ? "border-foreground bg-muted"
              : "border-border bg-card"
          }`}
        >
          <Text
            size="sm"
            bold={filter === "today"}
            className="text-foreground"
          >
            Hari ini
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter Mendatang"
          onPress={() => setFilter("upcoming")}
          className={`flex-1 min-h-[44px] items-center justify-center rounded-full border ${
            filter === "upcoming"
              ? "border-foreground bg-muted font-bold"
              : "border-border bg-card"
          }`}
        >
          <Text
            size="sm"
            bold={filter === "upcoming"}
            className="text-foreground"
          >
            Mendatang
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter Selesai"
          onPress={() => setFilter("completed")}
          className={`flex-1 min-h-[44px] items-center justify-center rounded-full border ${
            filter === "completed"
              ? "border-foreground bg-muted font-bold"
              : "border-border bg-card"
          }`}
        >
          <Text
            size="sm"
            bold={filter === "completed"}
            className="text-foreground"
          >
            Selesai
          </Text>
        </Pressable>
      </HStack>

      {/* Perlu Tindakan */}
      <VStack space="xs">
        <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
          PERLU TINDAKAN
        </Heading>
        {!hasData && (isLoading || hasError) ? null : !pendingResult ? (
          <EmptyState
            label="Tidak ada hasil yang perlu diselesaikan"
            description="Hasil sesi akan muncul di sini setelah sesi selesai."
          />
        ) : (
          <Card className="border-2 border-foreground rounded-2xl p-4 bg-card gap-2">
            <HStack className="justify-between items-center">
              <Box className="border border-foreground rounded-xl px-2.5 py-0.5 bg-muted">
                <Text size="sm" bold className="text-foreground">
                  Hasil belum dikirim
                </Text>
              </Box>
              <Text size="sm" className="text-muted-foreground">
                Selesai {pendingResult.finishedTime}
              </Text>
            </HStack>

            <Text size="md" bold className="text-foreground">
              {pendingResult.patientName}
            </Text>

            <Button
              className="h-[52px] w-full rounded-xl bg-foreground"
              onPress={() => onCompleteResult(pendingResult.id)}
            >
              <ButtonText className="text-background font-semibold">
                Selesaikan Hasil
              </ButtonText>
            </Button>
          </Card>
        )}
      </VStack>

      {/* Jadwal */}
      <VStack space="xs">
        <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
          JADWAL
        </Heading>
        {!hasData && (isLoading || hasError) ? null : filteredSessions.length === 0 ? (
          <EmptyState
            label={
              filter === "completed"
                ? "Belum ada sesi yang selesai"
                : filter === "upcoming"
                  ? "Belum ada jadwal sesi mendatang"
                  : "Belum ada jadwal sesi mendatang hari ini."
            }
            description="Jadwal akan muncul otomatis setelah sesi dikonfirmasi."
          />
        ) : (
          <VStack space="sm">
            {filteredSessions.map((item) => (
              <Card key={item.id} className="border border-border rounded-2xl p-4 bg-card gap-2">
                <HStack className="justify-between items-center">
                  <Text size="md" bold className="text-foreground flex-1 pr-2">
                    {item.patientName}
                  </Text>
                  <Box className="border border-border rounded-xl px-2.5 py-0.5 bg-muted">
                    <Text size="sm" bold className="text-foreground">
                      {item.statusLabel}
                    </Text>
                  </Box>
                </HStack>
                <Text size="sm" className="text-muted-foreground">
                  {item.timeLabel}
                </Text>
                <Button
                  size="sm"
                  className="h-11 w-full rounded-xl bg-foreground mt-1"
                  onPress={() => {
                    if (item.actionType === "result") {
                      onCompleteResult(item.id);
                    } else if (item.statusLabel === "Menunggu") {
                      (onViewPendingPayment ?? onEnterSession)(item.id);
                    } else {
                      onEnterSession(item.id);
                    }
                  }}
                >
                  <ButtonText className="text-background font-semibold">
                    {item.actionType === "result"
                      ? "Selesaikan Hasil"
                      : item.filter === "completed"
                        ? "Lihat Detail Sesi"
                        : "Masuk Ruang Sesi"}
                  </ButtonText>
                </Button>
              </Card>
            ))}
          </VStack>
        )}
      </VStack>

      {/* Info Notice */}
      <Box className="border border-dashed border-border rounded-2xl p-4 bg-muted/40">
        <Text size="sm" className="text-muted-foreground leading-relaxed">
          Sesi berpindah ke Selesai setelah hasil terkirim.
        </Text>
      </Box>
    </ScrollView>
  );
}
