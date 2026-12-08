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
  connectionNotice?: React.ReactNode;
  doctorName?: string;
  isAvailable?: boolean;
  isAvailabilityEnabled?: boolean;
  isAvailabilityPending?: boolean;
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
  connectionNotice,
  doctorName = "Praktisi",
  isAvailable = true,
  isAvailabilityEnabled = true,
  isAvailabilityPending = false,
  availabilityHint = "Kasus baru hanya masuk saat ini aktif.",
  verificationBanner,
  pendingResultTitle = "Hasil sesi belum dikirim",
  pendingResultSubtitle = "Selesaikan dan kirim ringkasan hasil sesi agar pasien dapat segera menerimanya.",
  pendingResultCta = "Selesaikan Hasil",
  offerCount,
  nextSessionLabel = "Ketuk untuk membuka daftar sesi aktif",
  incomeSummaryLabel = "Lihat ringkasan pendapatan & rekening",
  onToggleAvailability,
  onOpenNotifications,
  onCompleteResults,
  onViewOffers,
  onOpenNextSession,
  onViewIncome,
}: PractitionerDashboardViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, gap: 18, paddingBottom: 110 }}
      showsVerticalScrollIndicator={false}
      testID="practitioner-dashboard-scroll"
    >
      {/* Top Header */}
      <View className="flex-row items-center justify-between pt-2">
        <View className="gap-0.5 flex-1 pr-2">
          <Text className="text-[26px] font-bold text-[#222222]">Halo, {doctorName}</Text>
          <Text className="text-[15px] text-[#555555]">Yang perlu kamu selesaikan hari ini.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifikasi"
          testID="btn-practitioner-notifications"
          onPress={() => { haptics.light(); onOpenNotifications?.(); }}
          className="w-11 h-11 border-[1.5px] border-dashed border-[#555555] rounded-xl items-center justify-center bg-white active:bg-stone-100"
        >
          <AppIcon icon={Bell} size={22} tone="foreground" />
        </Pressable>
      </View>

      {connectionNotice}

      {/* Verification / Onboarding Banner when practitioner is unregistered or not VERIFIED */}
      {verificationBanner && (
        <View
          className={`border-[1.5px] rounded-[14px] p-4 gap-2.5 ${
            verificationBanner.status === "REJECTED"
              ? "border-[#CF2424] bg-[#FEF2F2]"
              : "border-[#D97706] bg-[#FFFBEB]"
          }`}
        >
          <Text className="text-[15px] font-bold text-[#222222]">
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
            className="h-11 rounded-[10px] bg-[#222222] items-center justify-center active:opacity-90 mt-0.5"
          >
            <Text className="text-sm font-semibold text-white">
              {verificationBanner.ctaLabel}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Switch Availability Card */}
      <View className="flex-row items-center justify-between min-h-[60px] border-[1.5px] border-[#333333] rounded-[14px] px-4 py-2 bg-white">
        <View className="flex-1 mr-3">
          <Text className="text-[15px] font-bold text-[#222222]">Siap menerima kasus</Text>
          <Text className="text-sm text-[#555555] mt-0.5">{availabilityHint}</Text>
        </View>
        <Switch
          value={isAvailable}
          onValueChange={(val) => { haptics.selection(); onToggleAvailability?.(val); }}
          disabled={!isAvailabilityEnabled || isAvailabilityPending}
          trackColor={{ false: "#d1d5db", true: "#222222" }}
          thumbColor="#ffffff"
          accessibilityLabel="Siap menerima kasus"
          testID="switch-availability"
        />
      </View>

      {/* Urgent Action Card: Perlu Tindakan */}
      <View className="border-[2.5px] border-[#222222] rounded-[14px] p-4 gap-2.5 bg-white">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold tracking-wider text-[#222222]">PERLU TINDAKAN</Text>
          <View className="border-[1.5px] border-[#333333] rounded-xl px-2.5 py-0.5">
            <Text className="text-sm font-semibold text-[#222222]">Periksa</Text>
          </View>
        </View>
        <Text className="text-[17px] font-bold text-[#222222]">{pendingResultTitle}</Text>
        <Text className="text-sm leading-relaxed text-[#555555]">
          {pendingResultSubtitle}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Selesaikan Hasil"
          testID="btn-complete-results"
          onPress={() => { haptics.medium(); onCompleteResults?.(); }}
          className="h-[52px] border-[1.5px] border-[#222222] rounded-[10px] bg-[#222222] items-center justify-center active:opacity-90 mt-1"
        >
          <Text className="text-[16px] font-semibold text-white">{pendingResultCta}</Text>
        </Pressable>
      </View>

      {/* New Offers Waiting Card */}
      <View className="flex-row items-center justify-between border-[1.5px] border-[#333333] rounded-[14px] p-4 bg-white">
        <View className="flex-1 mr-3 gap-0.5">
          <Text className="text-[16px] font-bold text-[#222222]">
            {typeof offerCount === "number" && offerCount > 0
              ? `Penawaran kasus baru (${offerCount})`
              : "Penawaran kasus baru"}
          </Text>
          <Text className="text-sm text-[#555555]">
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
          className="h-11 px-4 border-[1.5px] border-[#222222] rounded-[10px] items-center justify-center bg-white active:bg-stone-100"
        >
          <Text className="text-[15px] font-semibold text-[#222222]">Lihat</Text>
        </Pressable>
      </View>

      {/* Next Schedule Section */}
      <View className="gap-2">
        <Text className="text-sm font-bold tracking-wider text-[#555555]">JADWAL BERIKUTNYA</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lihat jadwal sesi mendatang"
          testID="btn-next-schedule"
          onPress={() => { haptics.selection(); onOpenNextSession?.(); }}
          className="flex-row items-center justify-between min-h-[60px] border-[1.5px] border-[#333333] rounded-[14px] px-4 py-2.5 bg-white active:bg-stone-50"
        >
          <View className="flex-1 mr-2">
            <Text className="text-[15px] font-bold text-[#222222]">Jadwal sesi mendatang</Text>
            <Text className="text-sm text-[#555555] mt-0.5">{nextSessionLabel}</Text>
          </View>
          <AppIcon icon={ChevronRight} size={18} tone="foreground" />
        </Pressable>
      </View>

      {/* Income Summary Banner */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pendapatan bulan ini"
        testID="btn-income-banner"
        onPress={() => { haptics.selection(); onViewIncome?.(); }}
        className="flex-row items-center justify-between min-h-[56px] border-[1.5px] border-dashed border-[#555555] rounded-[14px] px-4 bg-white active:bg-stone-50"
      >
        <Text className="text-sm text-[#222222] flex-1 pr-2">
          Saldo dan aktivitas: <Text className="font-bold">{incomeSummaryLabel}</Text>
        </Text>
        <AppIcon icon={ChevronRight} size={18} tone="foreground" />
      </Pressable>
    </ScrollView>
  );
}
