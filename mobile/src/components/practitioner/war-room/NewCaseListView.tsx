import React from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { AppIcon } from "@/components/common/AppIcon";

export interface MatchingOfferItem {
  id: string;
  urgency: string;
  remainingTime: string;
  deadlineAt?: string | null;
  chiefComplaint?: string;
  summary?: string;
  waitingMinutes?: number;
  requiredCompetency?: string;
  serviceFormat?: string;
}

interface NewCaseListViewProps {
  offers?: MatchingOfferItem[];
  onViewCases?: () => void;
  onBack?: () => void;
  onSelectOffer?: (offer: MatchingOfferItem) => void;
}

export function NewCaseListView({
  offers = [],
  onBack,
  onViewCases,
  onSelectOffer,
}: NewCaseListViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, paddingBottom: 132, gap: 12 }}
      showsVerticalScrollIndicator={false}
      testID="new-case-list-scroll"
    >
      {/* Header */}
      <View className="flex-row flex-wrap items-center justify-between -ml-3">
        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali ke Beranda"
            testID="btn-back-to-dashboard"
            onPress={() => { haptics.light(); onBack?.(); }}
            className="w-12 h-12 items-center justify-center rounded-full active:bg-stone-200/50"
          >
            <AppIcon icon={ChevronLeft} size={24} tone="foreground" />
          </Pressable>
          <Text className="text-[17px] font-bold text-[#222222]">Kasus baru</Text>
        </View>
        <View className="border border-border rounded-xl px-2.5 py-0.5">
          <Text className="text-sm font-semibold text-[#222222]">Siap</Text>
        </View>
      </View>

      {/* Notice Banner */}
      <View className="rounded-xl p-3 bg-stone-50/60">
        <Text className="text-sm leading-relaxed text-[#333333]">
          Identitas pasien disembunyikan hingga Anda menerima kasus.
        </Text>
      </View>

      {/* Offers Cards */}
      {offers.length === 0 ? (
        <View className="border border-border rounded-2xl p-5 bg-white">
          <Text className="text-[16px] font-bold text-[#222222]">Belum ada kasus baru</Text>
          <Text className="text-sm text-[#555555] mt-1">
            Tawaran yang sesuai akan muncul otomatis.
          </Text>
        </View>
      ) : (
        offers.map((item, idx) => {
        const isUrgent = item.urgency === "Kritis" || item.urgency === "Mendesak";
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={[item.urgency, item.requiredCompetency, item.chiefComplaint ?? item.summary ?? "Ringkasan belum tersedia"].filter(Boolean).join(", ")}
            testID={`btn-offer-item-${idx}`}
            onPress={() => {
              haptics.selection();
              onSelectOffer?.(item);
            }}
            className={`flex-col gap-2 rounded-2xl p-4 bg-white active:bg-stone-50 ${
              isUrgent ? "border-2 border-amber-600" : "border border-border"
            }`}
          >
            <View className="flex-row flex-wrap items-center justify-between">
              <View className="border border-border rounded-xl px-2.5 py-0.5">
                <Text className="text-sm font-bold text-[#222222]">{item.urgency}</Text>
              </View>
              {item.remainingTime && item.remainingTime !== "—" ? (
                <Text className="text-sm font-bold text-[#222222]">Sisa {item.remainingTime}</Text>
              ) : null}
            </View>
            <Text className="text-[16px] font-bold text-[#222222]">{item.chiefComplaint ?? item.summary ?? "Ringkasan belum tersedia"}</Text>
            {item.requiredCompetency && (
              <Text className="text-sm text-[#4A3B6B]">{item.requiredCompetency}</Text>
            )}
            {item.chiefComplaint && item.summary && (
              <Text className="text-sm leading-snug text-[#555555]">{item.summary}</Text>
            )}
            {item.waitingMinutes ? (
              <Text className="text-sm text-[#555555]">Menunggu {item.waitingMinutes} menit</Text>
            ) : null}
          </Pressable>
        );
      })
      )}

      {offers.length > 0 && (
        <View className="rounded-xl p-3.5 bg-stone-50/60 mt-1">
          <Text className="text-sm leading-relaxed text-[#555555]">
            Kasus yang sudah diterima praktisi lain tidak tampil di sini.
          </Text>
        </View>
      )}

      {onViewCases && (
        <Pressable accessibilityRole="button" onPress={onViewCases}
          className="min-h-[48px] justify-center items-center rounded-xl bg-primary px-4 py-3">
          <Text className="text-base font-semibold text-primary-foreground">Lihat kasus saya</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali ke Beranda"
        testID="btn-bottom-return-dashboard"
        onPress={() => { haptics.light(); onBack?.(); }}
        className="min-h-[48px] items-center justify-center mt-auto active:opacity-70"
      >
        <Text className="text-[15px] font-semibold text-[#222222]">Kembali ke Beranda</Text>
      </Pressable>
    </ScrollView>
  );
}
