import React from "react";
import { ArrowLeft } from "lucide-react-native";
import { Box, Text, Card, Badge, BadgeText, VStack, HStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";

export interface UpcomingScheduleItem {
  id: string;
  practitionerName: string;
  dateLabel: string;
  statusLabel: string;
  canReschedule?: boolean;
}

export interface PendingSchedulePaymentItem {
  id: string;
  title: string;
  subtitle: string;
  needsSchedule?: boolean;
  checkStatus?: boolean;
  release?: () => void;
  isReleasing?: boolean;
  review?: boolean;
}

export interface UpcomingScheduleViewProps {
  upcomingSessions?: UpcomingScheduleItem[];
  pendingPayments?: PendingSchedulePaymentItem[];
  onBack: () => void;
  onEnterSession: (sessionId?: string) => void;
  onReschedule: (sessionId?: string) => void;
  onPayPendingSession: (itemId?: string) => void;
  onContactSupport: () => void;
}

export function UpcomingScheduleView({
  upcomingSessions = [],
  pendingPayments = [],
  onBack,
  onEnterSession,
  onReschedule,
  onPayPendingSession,
  onContactSupport,
}: UpcomingScheduleViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: 40,
        gap: 18,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Header with Back Button (Wireframe RW3) */}
      <HStack space="xs" className="items-center -ml-3">
        <Pressable
          testID="btn-back-upcoming"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke sesi"
          className="w-11 h-11 items-center justify-center rounded-full"
        >
          <AppIcon icon={ArrowLeft} size={24} tone="foreground" />
        </Pressable>
        <Text size="md" bold className="text-foreground text-[17px] font-bold">
          Jadwal mendatang
        </Text>
      </HStack>

      {/* Confirmed Schedule Card (Wireframe RW3) */}
      {upcomingSessions.length ? upcomingSessions.map(session => (
        <Card key={session.id}
          testID="confirmed-schedule-card"
          className="border-[2.5px] border-foreground rounded-2xl p-4 bg-card gap-2.5"
        >
          <Box className="self-start">
            <Badge
              variant="outline"
              className="border-2 border-foreground rounded-full px-2.5 py-0.5 bg-card"
            >
              <BadgeText className="text-foreground text-sm font-bold">
                {session.statusLabel}
              </BadgeText>
            </Badge>
          </Box>

          <VStack space="xs">
            <Text size="md" bold className="text-foreground text-[17px] font-bold">
              {session.practitionerName}
            </Text>
            <Text size="sm" className="text-muted-foreground text-sm">
              {session.dateLabel}
            </Text>
          </VStack>

          <VStack space="sm" className="pt-2">
            <Button
              testID="btn-masuk-sesi"
              size="lg"
              onPress={() => onEnterSession(session.id)}
              className="h-[52px] w-full rounded-xl bg-foreground border-[1.5px] border-foreground items-center justify-center"
            >
              <ButtonText className="text-background text-base font-semibold">
                Masuk Sesi
              </ButtonText>
            </Button>

            {session.canReschedule && (
              <Button
                testID="btn-ubah-jadwal"
                variant="outline"
                size="lg"
                onPress={() => onReschedule(session.id)}
                className="h-[52px] w-full rounded-xl border-[1.5px] border-foreground items-center justify-center bg-card"
              >
                <ButtonText className="text-foreground text-base font-semibold">
                  Ubah Jadwal
                </ButtonText>
              </Button>
            )}
          </VStack>
        </Card>
      )) : (
        <Card
          testID="confirmed-schedule-card"
          className="border-[1.5px] border-border rounded-2xl p-4 bg-card gap-2"
        >
          <VStack space="xs">
            <Text size="md" bold className="text-foreground text-[17px] font-bold">
              Belum ada jadwal terkonfirmasi
            </Text>
            <Text size="sm" className="text-muted-foreground text-sm">
              Jadwal konsultasi aktif atau sesi lanjutan yang sudah terkonfirmasi akan tampil di sini.
            </Text>
          </VStack>
        </Card>
      )}

      {/* Reschedule Policy Section (Wireframe RW3) */}
      <VStack space="xs">
        <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider font-bold">
          MENGUBAH JADWAL
        </Text>
        <Box className="border-[1.5px] border-dashed border-muted-foreground/60 rounded-xl p-3 bg-card/60">
          <Text size="sm" className="text-foreground text-sm leading-relaxed">
            Pilih jadwal pengganti dari waktu yang tersedia untuk sesi lanjutan.
          </Text>
        </Box>
      </VStack>

      {/* Sesi Berikutnya / Menunggu Pembayaran Section (Wireframe RW3) */}
      <VStack space="xs">
        <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider font-bold">
          SESI BERIKUTNYA
        </Text>
        <Card className="border-[1.5px] border-border rounded-xl bg-card overflow-hidden">
          {pendingPayments.length ? pendingPayments.map(item => (
            <VStack key={item.id} className="border-b border-border">
            {item.review ? (
              <Text className="p-4">Rekomendasi sedang ditinjau admin.</Text>
            ) : <Pressable
              disabled={item.isReleasing}
              testID="btn-bayar-pending"
              onPress={() => onPayPendingSession(item.id)}
              accessibilityRole="button"
              accessibilityLabel={item.checkStatus ? "Periksa status slot" : item.needsSchedule ? "Pilih jadwal" : "Bayar sesi mendatang"}
              className="flex-row items-center justify-between min-h-[68px] px-4 py-3"
            >
              <VStack space="xs" className="flex-1 pr-3">
                <Text size="md" bold className="text-foreground text-[15px] font-bold">
                  {item.title}
                </Text>
                <Text size="sm" className="text-muted-foreground text-sm">
                  {item.subtitle}
                </Text>
              </VStack>
              <HStack space="xs" className="items-center">
                <Text size="sm" bold className="text-foreground font-semibold">
                  {item.checkStatus ? "Periksa ›" : item.needsSchedule ? "Jadwalkan ›" : "Bayar ›"}
                </Text>
              </HStack>
            </Pressable>}
            {item.release && (
              <Button variant="outline" isDisabled={item.isReleasing} onPress={item.release}>
                <ButtonText>Lepas jadwal sementara</ButtonText>
              </Button>
            )}
            </VStack>
          )) : (
            <Box className="px-4 py-3.5">
              <Text size="md" bold className="text-foreground text-[15px] font-bold">
                Belum ada pembayaran tertunda
              </Text>
              <Text size="sm" className="text-muted-foreground text-sm mt-0.5">
                Menunggu pembayaran untuk sesi lanjutan atau tagihan baru akan tampil di sini.
              </Text>
            </Box>
          )}
        </Card>
      </VStack>

      {/* Help Link Footer */}
      <Box className="mt-auto pt-4 items-center">
        <Pressable
          testID="btn-bantuan-jadwal"
          onPress={onContactSupport}
          accessibilityRole="button"
          accessibilityLabel="Butuh bantuan soal jadwal?"
          className="items-center justify-center min-h-[44px] py-2"
        >
          <Text size="md" bold className="text-foreground font-semibold text-[15px]">
            Butuh bantuan soal jadwal?
          </Text>
        </Pressable>
      </Box>
    </ScrollView>
  );
}
