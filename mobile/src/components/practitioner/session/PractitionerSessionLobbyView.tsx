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
import type { LobbySessionFilter } from "@/utils/practitioner-session";

export interface LobbySessionItem {
  id: string;
  patientName: string;
  timeLabel: string;
  statusLabel: string;
  filter: LobbySessionFilter;
  actionType: "session" | "result" | "summary";
}

export interface PractitionerSessionLobbyViewProps {
  pendingResult?: {
    id: string;
    patientName: string;
    finishedTime: string;
  } | null;
  sessions?: LobbySessionItem[];
  filter?: LobbySessionFilter;
  onChangeFilter?: (filter: LobbySessionFilter) => void;
  onEnterSession: (consultationId: string) => void;
  onCompleteResult: (consultationId: string) => void;
  onViewPendingPayment?: (consultationId: string) => void;
}

type SessionFilter = LobbySessionFilter;

export function PractitionerSessionLobbyView({
  pendingResult = null,
  sessions = [],
  filter: controlledFilter,
  onChangeFilter,
  onEnterSession,
  onCompleteResult,
  onViewPendingPayment,
}: PractitionerSessionLobbyViewProps) {
  const [localFilter, setLocalFilter] = useState<SessionFilter>("today");
  const filter = controlledFilter ?? localFilter;
  const setFilter = (next: SessionFilter) => {
    setLocalFilter(next);
    onChangeFilter?.(next);
  };

  const todayCount = sessions.filter((item) => item.filter === "today").length;
  const upcomingCount = sessions.filter((item) => item.filter === "upcoming").length;
  const completedCount = sessions.filter((item) => item.filter === "completed").length;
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

      {/* Filter Tabs */}
      <HStack space="sm" className="gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter Hari ini"
          onPress={() => setFilter("today")}
          className={`flex-1 min-h-[44px] items-center justify-center rounded-full ${
            filter === "today"
              ? "border-2 border-foreground bg-muted"
              : "border border-border bg-card"
          }`}
        >
          <Text
            size="sm"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            bold={filter === "today"}
            className="text-foreground px-2"
          >
            {todayCount > 0 ? `Hari ini (${todayCount})` : "Hari ini"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter Mendatang"
          onPress={() => setFilter("upcoming")}
          className={`flex-1 min-h-[44px] items-center justify-center rounded-full ${
            filter === "upcoming"
              ? "border-2 border-foreground bg-muted"
              : "border border-border bg-card"
          }`}
        >
          <Text
            size="sm"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            bold={filter === "upcoming"}
            className="text-foreground px-2"
          >
            {upcomingCount > 0 ? `Mendatang (${upcomingCount})` : "Mendatang"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filter Selesai"
          onPress={() => setFilter("completed")}
          className={`flex-1 min-h-[44px] items-center justify-center rounded-full ${
            filter === "completed"
              ? "border-2 border-foreground bg-muted"
              : "border border-border bg-card"
          }`}
        >
          <Text
            size="sm"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            bold={filter === "completed"}
            className="text-foreground px-2"
          >
            {completedCount > 0 ? `Selesai (${completedCount})` : "Selesai"}
          </Text>
        </Pressable>
      </HStack>

      {/* Perlu Tindakan */}
      <VStack space="xs">
        <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
          PERLU TINDAKAN
        </Heading>
        {!pendingResult ? (
          <Box className="border border-border rounded-2xl bg-card p-4">
            <Text size="sm" className="text-muted-foreground">
              Belum ada hasil sesi yang menunggu penyelesaian.
            </Text>
          </Box>
        ) : (
          <Card className="border-2 border-foreground rounded-2xl p-4 bg-card gap-2">
            <HStack className="flex-wrap justify-between items-center gap-y-1.5">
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
        {filteredSessions.length === 0 ? (
          <Box className="border border-border rounded-2xl bg-card p-4">
            <Text size="sm" className="text-muted-foreground">
              {filter === "completed"
                ? "Belum ada sesi yang selesai."
                : filter === "upcoming"
                  ? "Belum ada jadwal sesi mendatang."
                  : "Belum ada jadwal sesi mendatang hari ini."}
            </Text>
          </Box>
        ) : (
          <VStack space="sm">
            {filteredSessions.map((item) => (
              <Card key={item.id} className="border border-border rounded-2xl p-4 bg-card gap-2">
                <HStack className="flex-wrap justify-between items-center gap-y-1.5">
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
                {item.actionType === "summary" && (
                  <Button variant="outline" className="h-11 w-full" onPress={() => onCompleteResult(item.id)}>
                    <ButtonText>Lihat hasil sesi</ButtonText>
                  </Button>
                )}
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
                      : item.actionType === "summary" ? "Lihat percakapan"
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
