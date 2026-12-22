import React from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { ChevronLeft, Lock } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { AppIcon } from "@/components/common/AppIcon";
import { MatchingOfferItem } from "./NewCaseListView";

interface CaseSummaryViewProps {
  caseData?: MatchingOfferItem;
  onRetryBrief?: () => void;
  claimBlocked?: boolean;
  isClaiming?: boolean;
  onBack?: () => void;
  onAcceptCase?: () => void;
}

export function CaseSummaryView({
  caseData,
  claimBlocked = false,
  isClaiming = false,
  onRetryBrief,
  onBack,
  onAcceptCase,
}: CaseSummaryViewProps) {
  const remaining = caseData?.remainingTime;
  const urgency = caseData?.urgency || "Urgensi belum tersedia";
  const waitingMinutes = caseData?.waitingMinutes;
  const chiefComplaint = caseData?.chiefComplaint;
  const { requiredCompetency, serviceFormat } = caseData ?? {};

  return (
    <ScrollView
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, gap: 18 }}
      showsVerticalScrollIndicator={false}
      testID="case-summary-scroll"
    >
      {/* Top Header */}
      <View className="flex-row flex-wrap items-center justify-between -ml-3">
        <View className="flex-row items-center gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali ke daftar kasus"
            testID="btn-back-to-offers"
            onPress={() => { haptics.light(); onBack?.(); }}
            className="w-12 h-12 items-center justify-center rounded-full active:bg-stone-200/50"
          >
            <AppIcon icon={ChevronLeft} size={24} tone="foreground" />
          </Pressable>
          <Text className="text-[17px] font-bold text-[#222222]">Ringkasan kasus</Text>
        </View>
        {remaining && remaining !== "—" && (
          <View className="border border-border rounded-xl px-2.5 py-0.5">
            <Text className="text-sm font-bold text-[#222222]">Sisa {remaining}</Text>
          </View>
        )}
      </View>

      {!caseData?.id ? (
        <Text accessibilityLiveRegion="polite" className="text-base text-foreground">
          Kasus tidak tersedia. Kembali ke daftar untuk melihat penawaran terbaru.
        </Text>
      ) : (
        <>
          {/* Urgency & Waiting Pill */}
          <View className="flex-row flex-wrap items-center gap-2">
            <View className="border border-border rounded-xl px-2.5 py-0.5">
              <Text className="text-sm font-bold text-[#222222]">{urgency}</Text>
            </View>
            {waitingMinutes !== undefined ? (
              <Text className="text-sm text-[#555555]">Menunggu {waitingMinutes} menit</Text>
            ) : null}
          </View>

          {onRetryBrief && (
            <View className="gap-1">
              <Text accessibilityLiveRegion="polite" className="text-sm text-muted-foreground">
                Detail kasus belum bisa diperbarui.
              </Text>
              <Pressable accessibilityRole="button" onPress={onRetryBrief}
                className="min-h-[48px] justify-center">
                <Text className="text-base font-semibold text-primary">Muat ulang detail</Text>
              </Pressable>
            </View>
          )}

          {chiefComplaint && (
            <View className="gap-2">
              <Text className="text-sm font-bold tracking-wider text-[#555555]">KELUHAN UTAMA</Text>
              <Text className="text-base text-[#222222]">{chiefComplaint}</Text>
            </View>
          )}

          {[
            { title: "Ringkasan awal", value: caseData.summary },
            { title: "Kompetensi dibutuhkan", value: requiredCompetency },
            { title: "Format layanan", value: serviceFormat },
          ].map(({ title, value }) => value ? (
            <View key={title} className="gap-1">
              <Text className="text-sm text-muted-foreground">{title}</Text>
              <Text className="text-base text-foreground">{value}</Text>
            </View>
          ) : null)}
          {!caseData.summary && !chiefComplaint && !onRetryBrief && (
            <Text className="text-sm text-muted-foreground">Ringkasan belum tersedia.</Text>
          )}

          {/* Privacy Notice */}
          <View className="flex-row items-start gap-2.5 rounded-xl p-3.5 bg-stone-50/60">
            <AppIcon icon={Lock} size={18} tone="foreground" />
            <Text className="flex-1 text-sm leading-relaxed text-[#333333]">
              Identitas pasien disembunyikan hingga Anda menerima kasus.
            </Text>
          </View>

        </>
      )}
      {/* Action Buttons */}
      <View className="mt-auto gap-1">
        {caseData?.id && onAcceptCase ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={claimBlocked ? "Klaim belum tersedia" : "Terima Kasus"}
            testID="btn-accept-case"
            disabled={isClaiming || claimBlocked}
            accessibilityState={{ disabled: isClaiming || claimBlocked, busy: isClaiming }}
            onPress={onAcceptCase}
            className={`min-h-[52px] px-4 py-3 rounded-xl items-center justify-center active:opacity-90 ${
              isClaiming || claimBlocked ? "bg-[#555555] opacity-70" : "bg-primary"
            }`}
          >
            <Text className="text-[16px] font-semibold text-white">
              {isClaiming ? "Memproses..." : claimBlocked ? "Klaim belum tersedia" : "Terima Kasus"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke daftar"
          testID="btn-cancel-summary"
          onPress={() => { haptics.light(); onBack?.(); }}
          className="min-h-[48px] items-center justify-center active:opacity-70"
        >
          <Text className="text-[15px] font-semibold text-[#222222]">Kembali ke daftar</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
