import React from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { haptics } from "@/utils/haptics";

interface CaseTakenViewProps {
  onViewOtherOffers?: () => void;
  onBackToDashboard?: () => void;
}

export function CaseTakenView({
  onViewOtherOffers,
  onBackToDashboard,
}: CaseTakenViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, gap: 18 }}
      showsVerticalScrollIndicator={false}
      testID="case-taken-scroll"
    >
      <View className="items-center gap-2.5 mt-14 text-center">
        <View
          aria-hidden={true}
          className="w-[72px] h-[72px]  rounded-full items-center justify-center bg-white"
        >
          <Text className="text-[32px] font-bold text-[#222222]">!</Text>
        </View>
        <Text className="text-[26px] font-bold text-[#222222] mt-1.5 text-center">
          Kasus sudah diambil praktisi lain
        </Text>
        <Text className="text-[15px] leading-relaxed text-[#555555] text-center">
          Anda dapat kembali ke daftar untuk melihat tawaran lain.
        </Text>
      </View>

      <View className="rounded-xl p-3.5 bg-stone-50/60 mt-4">
        <Text className="text-sm leading-relaxed text-[#333333]">
          Tawaran baru akan muncul di daftar kasus saat Anda siap menerima kasus.
        </Text>
      </View>

      <View className="mt-auto gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lihat Kasus Lain"
          testID="btn-taken-view-other-offers"
          onPress={() => { haptics.medium(); onViewOtherOffers?.(); }}
          className="min-h-[52px] px-4 py-3 rounded-xl bg-primary items-center justify-center active:opacity-90"
        >
          <Text className="text-[16px] font-semibold text-white">Lihat Kasus Lain</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ke Beranda"
          testID="btn-taken-back-dashboard"
          onPress={() => { haptics.light(); onBackToDashboard?.(); }}
          className="min-h-[48px] items-center justify-center active:opacity-70"
        >
          <Text className="text-[15px] font-semibold text-[#222222]">Ke Beranda</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
