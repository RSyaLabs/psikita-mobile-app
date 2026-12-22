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
import { ArrowLeft } from "lucide-react-native";

interface PatientContextViewProps {
  patientName?: string;
  patientBio?: string;
  chiefComplaint?: string;
  functionalImpact?: string;
  triage?: { recordedAt?: string; levelLabel: string; hasRedFlags: boolean; score: number; questionnaireType: string; decisionLabel: string };
  historyQuery?: { isLoading: boolean; isError: boolean; isPaused?: boolean; refetch: () => void };
  triageQuery: { isPaused?: boolean; isLoading: boolean; isError: boolean; refetch: () => void };
  triageAnswers?: Array<{ label: string; value: string }>;
  sessionHistory?: Array<{ id: string; dateLabel: string; statusLabel: string }>;
  onBack: () => void;
}

export function PatientContextView({
  patientName = "Pasien",
  patientBio = "Rincian profil belum tersedia",
  chiefComplaint,
  functionalImpact,
  triage,
  triageQuery,
  historyQuery,
  triageAnswers = [],
  sessionHistory = [],
  onBack,
}: PatientContextViewProps) {
  const [showAll, setShowAll] = React.useState(false);
  const visibleHistory = showAll ? sessionHistory : sessionHistory.slice(0, 3);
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
        <Heading size="md" bold className="text-foreground">
          Detail pasien
        </Heading>
      </HStack>

      <ScrollView
        className="flex-1 px-5 py-4"
        contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Card className="rounded-2xl p-4 bg-muted gap-3">
          <HStack className="items-center gap-3">
            <Box className="w-12 h-12 rounded-full items-center justify-center bg-card">
              <Text bold className="text-primary" accessible={false}>
                {patientName.trim().charAt(0).toUpperCase()}
              </Text>
            </Box>
            <VStack className="flex-1 gap-1">
              <Heading size="lg" bold className="text-foreground">{patientName}</Heading>
              <Text size="sm" className="text-foreground">{patientBio}</Text>
            </VStack>
          </HStack>
          <Box className="border-t border-border pt-3">
            <Text size="sm" className="text-muted-foreground">
              Jaga kerahasiaan data pasien. Jangan bagikan di luar aplikasi.
            </Text>
          </Box>
        </Card>

        {/* Ringkasan Triase */}
        <VStack space="xs">
          <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
            RINGKASAN TRIASE
          </Heading>
          {triageQuery.isPaused && !triage ? (
            <Text>Periksa koneksi Anda. Hasil triase akan dimuat saat tersambung kembali.</Text>
          ) : triageQuery.isLoading ? (
            <Text>Memuat hasil triase…</Text>
          ) : triageQuery.isError && !triage ? (
            <VStack space="sm">
              <Text>Hasil triase belum dapat dimuat.</Text>
              <Button onPress={() => triageQuery.refetch()}>
                <ButtonText>Coba lagi</ButtonText>
              </Button>
            </VStack>
          ) : triage ? (
            <Card className="p-4 gap-3 rounded-2xl border border-border">
              {triage.hasRedFlags && (
                <Box className="rounded-xl bg-red-50 p-3 border border-red-200">
                  <Text bold accessibilityRole="alert" className="text-red-800">
                    Ada tanda peringatan pada hasil triase
                  </Text>
                </Box>
              )}
              {triage.recordedAt && <Text size="sm" className="text-muted-foreground">Dicatat {triage.recordedAt}</Text>}
              {(triageQuery.isError || triageQuery.isPaused) && (
                <VStack space="xs">
                  <Text>Hasil terakhir ditampilkan. Pembaruan tertunda.</Text>
                  <Button variant="outline" onPress={() => triageQuery.refetch()}>
                    <ButtonText>Coba lagi</ButtonText>
                  </Button>
                </VStack>
              )}
              <HStack className="flex-wrap gap-3">
                <VStack className="flex-1 min-w-[112px] gap-1">
                  <Text size="sm" className="text-muted-foreground">Tingkat urgensi</Text>
                  <Text bold size="lg">{triage.levelLabel}</Text>
                </VStack>
                <VStack className="flex-1 min-w-[112px] gap-1">
                  <Text size="sm" className="text-muted-foreground">
                    Skor {triage.questionnaireType === "PHQ_9" ? "PHQ-9" : "skrining"}
                  </Text>
                  <Text bold size="lg">{triage.score}</Text>
                </VStack>
              </HStack>
              <Box className="border-t border-border pt-3">
                <Text size="sm" className="text-muted-foreground">Keputusan triase</Text>
                <Text bold>{triage.decisionLabel}</Text>
              </Box>
              {chiefComplaint && <Text>Keluhan utama: {chiefComplaint}</Text>}
              {functionalImpact && <Text>Dampak fungsional: {functionalImpact}</Text>}
            </Card>
          ) : (
            <Text>Hasil triase belum tersedia untuk sesi ini.</Text>
          )}
        </VStack>

        {/* Jawaban Triase */}
        {triageAnswers.length > 0 && (
          <VStack space="xs">
            <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
              JAWABAN TRIASE
            </Heading>
            <Box className="border border-border rounded-2xl bg-card overflow-hidden">
              {triageAnswers.map((item, idx) => (
                <React.Fragment key={`${item.label}-${idx}`}>
                  {idx > 0 && <Box className="border-t border-dashed border-border" />}
                  <VStack space="xs" className="p-3.5">
                    <Text size="sm" className="text-muted-foreground">
                      {item.label}
                    </Text>
                    <Text size="sm" className="text-foreground">
                      {item.value}
                    </Text>
                  </VStack>
                </React.Fragment>
              ))}
            </Box>
          </VStack>
        )}

        {/* Riwayat Sesi */}
        {(historyQuery || sessionHistory.length > 0) && (
          <VStack space="xs">
            <Heading size="sm" bold className="text-muted-foreground uppercase tracking-wider">
              RIWAYAT SESI
            </Heading>
            {historyQuery?.isError || historyQuery?.isPaused ? (
              <VStack space="xs">
                <Text>Riwayat sesi belum bisa diperbarui.</Text>
                <Button variant="outline" onPress={() => historyQuery.refetch()}>
                  <ButtonText>Coba lagi</ButtonText>
                </Button>
              </VStack>
            ) : !sessionHistory.length && (
              <Text>{historyQuery?.isLoading ? "Memuat riwayat…" : "Belum ada sesi lain yang ditampilkan."}</Text>
            )}
            {sessionHistory.length > 0 && (
            <Box className="border border-border rounded-2xl bg-card overflow-hidden">
              {visibleHistory.map((item, idx) => (
                <React.Fragment key={item.id}>
                  {idx > 0 && <Box className="border-t border-dashed border-border" />}
                  <HStack className="justify-between flex-wrap gap-2 items-center p-3.5">
                    <Text size="sm" className="text-foreground font-medium">
                      {item.dateLabel}
                    </Text>
                    <Text size="sm" bold className="text-muted-foreground">
                      {item.statusLabel}
                    </Text>
                  </HStack>
                </React.Fragment>
              ))}
              {sessionHistory.length > 3 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showAll }}
                  className="items-center justify-center min-h-[48px] border-t border-border"
                  onPress={() => setShowAll(value => !value)}
                >
                  <Text bold className="text-primary">
                    {showAll ? "Tampilkan lebih sedikit" : "Lihat semua sesi"}
                  </Text>
                </Pressable>
              )}
            </Box>
            )}
          </VStack>
        )}
      </ScrollView>

      {/* Footer Return Button */}
      <Box className="p-4 border-t border-border bg-card">
        <Button
          className="min-h-[52px] bg-primary rounded-xl"
          onPress={onBack}
        >
          <ButtonText className="text-primary-foreground font-semibold">
            Kembali ke Sesi
          </ButtonText>
        </Button>
      </Box>
    </Box>
  );
}
