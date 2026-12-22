import React from "react";
import { AlertCircle, ArrowLeftRight, BadgeCheck, Bell, Building2, Check, ChevronRight, Clock, FileText, HelpCircle, LogOut, Receipt } from "lucide-react-native";
import { Box, Text, VStack, HStack, Pressable, Button, ButtonText, ScrollView } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import { AccountHeader } from "@/components/common/AccountHeader";

interface PractitionerAccountHubViewProps {
  fullName?: string;
  title?: string;
  profession?: string;
  avatarUrl?: string;
  verificationStatus?: "VERIFIED" | "PENDING" | "REJECTED";
  canEditAvailability?: boolean;
  isReady?: boolean;
  bankStatus?: string;
  onOpenProfessionalProfile: () => void;
  onOpenAvailability: () => void;
  onOpenBankAccount: () => void;
  onOpenPayoutHistory: () => void;
  onSwitchToPatientView: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onSignOut: () => void;
}

export const PractitionerAccountHubView = React.memo(function PractitionerAccountHubView({
  fullName = "Mitra Praktisi",
  title = "Praktisi",
  profession,
  avatarUrl,
  verificationStatus,
  canEditAvailability = verificationStatus === "VERIFIED",
  isReady = false,
  bankStatus = "Menunggu verifikasi",
  onOpenProfessionalProfile,
  onOpenAvailability,
  onOpenBankAccount,
  onOpenPayoutHistory,
  onSwitchToPatientView,
  onOpenSettings,
  onOpenHelp,
  onSignOut,
}: PractitionerAccountHubViewProps) {
  const profileLabel = !verificationStatus ? "Periksa kembali status mitra"
    : profession === "PSYCHIATRIST" ? "Profil profesional, STR & SIP"
    : profession === "PSYCHOLOGIST" ? "Profil profesional & SIPP" : "Profil profesional & izin praktik";
  return (
    <VStack className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <VStack space="md">
          <AccountHeader name={fullName} subtitle={title.trim() === fullName.trim() ? undefined : title} avatarUrl={avatarUrl} />

          <VStack space="xs">
            <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider px-1 font-semibold">STATUS MITRA</Text>
            <Box className="border border-border bg-card rounded-2xl overflow-hidden">
              <Box className="p-4 flex-row items-center justify-between">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-emerald-500/10 items-center justify-center">
                    <BadgeCheck size={18} color="#059669" />
                  </Box>
                  <VStack className="flex-1">
                    <Text size="md" bold className="text-foreground">Pengajuan mitra</Text>
                    <Text
                      size="sm"
                      className={
                        verificationStatus === "VERIFIED"
                          ? "text-emerald-600 font-medium"
                          : verificationStatus === "REJECTED"
                            ? "text-destructive font-medium"
                            : "text-amber-600 font-medium"
                      }
                    >
                      {verificationStatus === "VERIFIED"
                        ? "Disetujui"
                        : verificationStatus === "REJECTED"
                          ? "Perlu perbaikan"
                          : verificationStatus === "PENDING"
                            ? "Menunggu verifikasi"
                            : "Belum diverifikasi"}
                    </Text>
                  </VStack>
                </HStack>
                <Box
                  className={`w-6 h-6 rounded-full items-center justify-center ${
                    verificationStatus === "VERIFIED"
                      ? "bg-emerald-500/15"
                      : verificationStatus === "REJECTED"
                        ? "bg-destructive/15"
                        : "bg-amber-500/15"
                  }`}
                >
                  {verificationStatus === "VERIFIED" ? (
                    <Check size={14} color="#059669" />
                  ) : verificationStatus === "REJECTED" ? (
                    <AlertCircle size={14} color="#DC2626" />
                  ) : (
                    <Clock size={14} color="#D97706" />
                  )}
                </Box>
              </Box>

              <Pressable onPress={() => { haptics.selection(); onOpenProfessionalProfile(); }} accessibilityRole="button" className="p-4 flex-row items-center justify-between border-t border-dashed border-border active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                    <FileText size={18} color="#4A3B6B" />
                  </Box>
                  <VStack className="flex-1">
                    <Text size="md" bold className="text-foreground">{profileLabel}</Text>
                    {verificationStatus === "PENDING" && (
                      <Text size="sm" className="text-muted-foreground">Tunggu hasil verifikasi.</Text>
                    )}
                    {verificationStatus === "REJECTED" && (
                      <Text size="sm" className="text-muted-foreground">Buka profil, lalu ketuk izin untuk meminta bantuan perbaikan.</Text>
                    )}
                  </VStack>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>
            </Box>
          </VStack>

          <VStack space="xs">
            <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider px-1 font-semibold">PRAKTIK</Text>
            <Box className="border border-border bg-card rounded-2xl overflow-hidden">
              {canEditAvailability && <Pressable onPress={() => { haptics.selection(); onOpenAvailability(); }} accessibilityRole="button" accessibilityLabel="Atur ketersediaan dan jam praktik" className="p-4 flex-row items-center justify-between active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                    <Clock size={18} color="#4A3B6B" />
                  </Box>
                  <VStack className="flex-1">
                    <Text size="md" bold className="text-foreground">Ketersediaan</Text>
                    <Text size="sm" className="text-muted-foreground">{isReady ? "Siap menerima kasus" : "Sedang istirahat"}</Text>
                  </VStack>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>}

              <Pressable onPress={() => { haptics.selection(); onOpenBankAccount(); }} accessibilityRole="button" accessibilityLabel="Pengaturan rekening bank" className="p-4 flex-row items-center justify-between border-t border-dashed border-border active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                    <Building2 size={18} color="#4A3B6B" />
                  </Box>
                  <VStack className="flex-1">
                    <Text size="md" bold className="text-foreground">Rekening bank</Text>
                    <Text
                      size="sm"
                      className={
                        bankStatus === "Terverifikasi"
                          ? "text-emerald-600 font-medium"
                          : "text-amber-600 font-medium"
                      }
                    >
                      {bankStatus}
                    </Text>
                  </VStack>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>

              <Pressable onPress={() => { haptics.selection(); onOpenPayoutHistory(); }} accessibilityRole="button" accessibilityLabel="Lihat riwayat pencairan pendapatan" className="p-4 flex-row items-center justify-between border-t border-dashed border-border active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                    <Receipt size={18} color="#4A3B6B" />
                  </Box>
                  <Text size="md" bold className="text-foreground flex-1">Riwayat pencairan</Text>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>
            </Box>
          </VStack>

          <VStack space="xs">
            <Text size="sm" bold className="text-muted-foreground uppercase tracking-wider px-1 font-semibold">AKUN</Text>
            <Box className="border border-border bg-card rounded-2xl overflow-hidden">
              <Pressable onPress={() => { haptics.selection(); onSwitchToPatientView(); }} accessibilityRole="button" accessibilityLabel="Beralih ke tampilan pasien" className="p-4 flex-row items-center justify-between active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-secondary/20 items-center justify-center">
                    <ArrowLeftRight size={18} color="#75618E" />
                  </Box>
                  <VStack className="flex-1">
                    <Text size="md" bold className="text-foreground">Beralih ke tampilan pasien</Text>
                    <Text size="sm" className="text-muted-foreground">Satu akun, dua peran</Text>
                  </VStack>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>

              <Pressable onPress={() => { haptics.selection(); onOpenSettings(); }} accessibilityRole="button" accessibilityLabel="Notifikasi dan preferensi" className="p-4 flex-row items-center justify-between border-t border-dashed border-border active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                    <Bell size={18} color="#4A3B6B" />
                  </Box>
                  <Text size="md" bold className="text-foreground flex-1">Notifikasi & preferensi</Text>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>

              <Pressable onPress={() => { haptics.selection(); onOpenHelp(); }} accessibilityRole="button" accessibilityLabel="Pusat bantuan praktisi" className="p-4 flex-row items-center justify-between border-t border-dashed border-border active:bg-muted">
                <HStack space="sm" className="items-center flex-1 pr-2">
                  <Box className="w-8 h-8 rounded-xl bg-primary/10 items-center justify-center">
                    <HelpCircle size={18} color="#4A3B6B" />
                  </Box>
                  <Text size="md" bold className="text-foreground flex-1">Bantuan</Text>
                </HStack>
                <ChevronRight size={18} color="#75618E" />
              </Pressable>
            </Box>
          </VStack>

          <Button variant="outline" onPress={() => { haptics.medium(); onSignOut(); }} accessibilityRole="button" accessibilityLabel="Keluar Akun" className="border-destructive/30 bg-destructive/5 h-12 rounded-xl mt-2 flex-row items-center justify-center active:opacity-80">
            <HStack space="sm" className="items-center justify-center">
              <LogOut size={18} color="#DC2626" />
              <ButtonText className="text-destructive font-bold text-base">Keluar Akun</ButtonText>
            </HStack>
          </Button>
        </VStack>
      </ScrollView>
    </VStack>
  );
});
