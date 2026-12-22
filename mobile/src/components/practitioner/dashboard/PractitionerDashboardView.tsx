import React from "react";
import { View, Text, Pressable, ScrollView, Switch } from "react-native";
import { Bell, ChevronRight } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { AppIcon } from "@/components/common/AppIcon";

export interface PractitionerVerificationBanner {
  status: "UNREGISTERED" | "PENDING" | "REJECTED";
  title: string;
  subtitle: string;
  ctaLabel: string;
  onPress: () => void;
}

interface PractitionerDashboardViewProps {
  showPracticeActions?: boolean;
  availabilityBusy?: boolean;
  hasTask?: boolean;
  showSessionShortcut?: boolean;
  doctorName?: string;
  isAvailable?: boolean;
  availabilityHint?: string;
  verificationBanner?: PractitionerVerificationBanner;
  pendingResultTitle?: string;
  pendingResultSubtitle?: string;
  pendingResultCta?: string;
  offerCount?: number;
  nextSessionLabel?: string;
  incomeSummaryLabel?: string;
  onToggleAvailability?: (value: boolean) => void;
  onOpenNotifications?: () => void;
  onCompleteResults?: () => void;
  onViewOffers?: () => void;
  onOpenNextSession?: () => void;
  onViewIncome?: () => void;
}

export function PractitionerDashboardView({
  doctorName = "Praktisi",
  isAvailable = false,
  availabilityBusy = false,
  hasTask = false,
  showSessionShortcut = true,
  availabilityHint = "Aktifkan untuk menerima tawaran baru.",
  verificationBanner,
  showPracticeActions = !verificationBanner,
  pendingResultTitle = "Hasil sesi belum dikirim",
  pendingResultSubtitle = "Selesaikan dan kirim ringkasan hasil sesi agar pasien dapat segera menerimanya.",
  pendingResultCta = "Selesaikan Hasil",
  offerCount,
  nextSessionLabel,
  incomeSummaryLabel,
  onToggleAvailability,
  onOpenNotifications,
  onCompleteResults,
  onViewOffers,
  onOpenNextSession,
  onViewIncome,
}: PractitionerDashboardViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 18, paddingBottom: 136 }}
      showsVerticalScrollIndicator={false}
      testID="practitioner-dashboard-scroll"
    >
      <View className="w-full max-w-[640px] md:max-w-[720px] self-center gap-[18px]">
      {/* Top Header */}
      <View className="flex-row items-center justify-between pt-2">
        <View className="gap-0.5 flex-1 pr-2">
          <Text className="text-[26px] font-bold text-foreground">Halo, {doctorName}</Text>
          <Text className="text-[15px] text-muted-foreground">Ringkasan praktik Anda</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifikasi"
          testID="btn-practitioner-notifications"
          onPress={() => { haptics.light(); onOpenNotifications?.(); }}
          className="w-12 h-12 border border-border rounded-xl items-center justify-center bg-white active:bg-stone-100"
        >
          <AppIcon icon={Bell} size={22} tone="foreground" />
        </Pressable>
      </View>

      {/* Verification / Onboarding Banner when practitioner is unregistered or not VERIFIED */}
      {verificationBanner && (
        <View
          className={`border-[1.5px] rounded-[14px] p-4 gap-2.5 ${
            verificationBanner.status === "REJECTED"
              ? "border-[#CF2424] bg-[#FEF2F2]"
              : "border-[#D97706] bg-[#FFFBEB]"
          }`}
        >
          <Text className="text-[15px] font-bold text-foreground">
            {verificationBanner.title}
          </Text>
          <Text className="text-sm leading-relaxed text-[#444444]">
            {verificationBanner.subtitle}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={verificationBanner.ctaLabel}
            onPress={() => {
              haptics.medium();
              verificationBanner.onPress();
            }}
            className="h-11 rounded-[10px] bg-primary items-center justify-center active:opacity-90 mt-0.5"
          >
            <Text className="text-sm font-semibold text-white">
              {verificationBanner.ctaLabel}
            </Text>
          </Pressable>
        </View>
      )}

      {showPracticeActions && <>
      {!verificationBanner && (
        <View className="flex-row items-center justify-between min-h-[60px] border border-border rounded-2xl px-4 py-2 bg-white">
          <View className="flex-1 mr-3">
            <Text className="text-[15px] font-bold text-foreground">{isAvailable ? "Siap menerima kasus" : "Penerimaan kasus nonaktif"}</Text>
            <Text className="text-sm text-muted-foreground mt-0.5">{availabilityHint}</Text>
          </View>
          <Switch
            disabled={availabilityBusy}
            value={isAvailable}
            onValueChange={(val) => { haptics.selection(); onToggleAvailability?.(val); }}
            trackColor={{ false: "#d1d5db", true: "#4A3B6B" }}
            thumbColor="#ffffff"
            accessibilityLabel={isAvailable ? "Siap menerima kasus" : "Aktifkan penerimaan kasus"}
            testID="switch-availability"
          />
        </View>
      )}

      {hasTask && (
      <View className="border border-primary/20 rounded-2xl p-4 gap-2.5 bg-primary/5">
        <Text className="text-sm font-bold tracking-wider text-primary">PERLU TINDAKAN</Text>
        <Text className="text-[17px] font-bold text-foreground">{pendingResultTitle}</Text>
        <Text className="text-sm leading-relaxed text-muted-foreground">
          {pendingResultSubtitle}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pendingResultCta}
          testID="btn-complete-results"
          onPress={() => { haptics.medium(); onCompleteResults?.(); }}
          className="min-h-[52px] px-3 py-2 rounded-[10px] bg-primary items-center justify-center active:opacity-90 mt-1"
        >
          <Text className="text-[16px] font-semibold text-white">{pendingResultCta}</Text>
        </Pressable>
      </View>

      )}

      {isAvailable && !verificationBanner && (
        <View className="flex-row items-center justify-between border border-border rounded-2xl p-4 bg-white">
          <View className="flex-1 mr-3 gap-0.5">
            <Text className="text-[16px] font-bold text-foreground">
              {typeof offerCount === "number" && offerCount > 0
                ? `Penawaran kasus baru (${offerCount})`
                : "Penawaran kasus baru"}
            </Text>
            <Text className="text-sm text-muted-foreground">
              {typeof offerCount === "number"
                ? offerCount > 0
                  ? `${offerCount} permintaan konsultasi menunggu respons Anda`
                  : "Belum ada penawaran baru saat ini"
                : "Periksa permintaan konsultasi masuk dari pasien"}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat kasus baru"
            testID="btn-view-new-offers"
            onPress={() => { haptics.medium(); onViewOffers?.(); }}
            className="min-h-12 px-4 border-[1.5px] border-[#222222] rounded-[10px] items-center justify-center bg-white active:bg-stone-100"
          >
            <Text className="text-[15px] font-semibold text-foreground">Lihat</Text>
          </Pressable>
        </View>
      )}

      {showSessionShortcut && (
      <View className="gap-2">
        <Text className="text-sm font-bold tracking-wider text-muted-foreground">SESI ANDA</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka sesi"
          testID="btn-next-schedule"
          onPress={() => { haptics.selection(); onOpenNextSession?.(); }}
          className="flex-row items-center justify-between min-h-[60px] border border-border rounded-2xl px-4 py-2.5 bg-white active:bg-stone-50"
        >
          <View className="flex-1 mr-2">
            <Text className="text-[15px] font-bold text-foreground">Daftar sesi</Text>
            {!!nextSessionLabel && <Text className="text-sm text-muted-foreground mt-0.5">{nextSessionLabel}</Text>}
          </View>
          <AppIcon icon={ChevronRight} size={18} tone="foreground" />
        </Pressable>
      </View>

      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={incomeSummaryLabel ? `Pendapatan dan rekening: ${incomeSummaryLabel}` : "Pendapatan dan rekening"}
        testID="btn-income-banner"
        onPress={() => { haptics.selection(); onViewIncome?.(); }}
        className="flex-row items-center justify-between min-h-[56px] border border-border rounded-[14px] px-4 bg-white active:bg-stone-50"
      >
        <Text className="text-sm text-foreground flex-1 pr-2 py-3">
          <Text className="font-bold">Pendapatan dan rekening</Text>{incomeSummaryLabel ? "\n" + incomeSummaryLabel : ""}
        </Text>
        <AppIcon icon={ChevronRight} size={18} tone="foreground" />
      </Pressable>
      </>}
      </View>
    </ScrollView>
  );
}
